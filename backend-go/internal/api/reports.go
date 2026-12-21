package api

import (
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/itsrenuka22/campusmarketplace/backend-go/internal/httpx"
	"github.com/jackc/pgx/v5"
)

var validReasons = map[string]bool{"SPAM": true, "FRAUD": true, "INAPPROPRIATE_CONTENT": true, "OTHER": true}

const reasonHelp = "Valid reasons: SPAM, FRAUD, INAPPROPRIATE_CONTENT, OTHER"

// ReportDTO mirrors the Java Report entity as serialized by Jackson.
type ReportDTO struct {
	ID            int64       `json:"id"`
	ListingID     string      `json:"listingId"`
	UserID        string      `json:"userId"`
	Reason        string      `json:"reason"`
	Notes         *string     `json:"notes"`
	EvidenceURL   *string     `json:"evidenceUrl"`
	CreatedAt     *httpx.Time `json:"createdAt"`
	Status        string      `json:"status"`
	UpdatedAt     *httpx.Time `json:"updatedAt"`
	ResolvedBy    *string     `json:"resolvedBy"`
	ResolvedAt    *httpx.Time `json:"resolvedAt"`
	EntityType    *string     `json:"entityType"`
	Description   *string     `json:"description"`
	ReporterEmail *string     `json:"reporterEmail"`
}

const reportCols = `id, listing_id, user_id, reason, notes, evidence_url, created_at, status, updated_at,
	resolved_by, resolved_at, entity_type, description, reporter_email`

func scanReports(rows pgx.Rows) ([]ReportDTO, error) {
	defer rows.Close()
	out := []ReportDTO{}
	for rows.Next() {
		var r ReportDTO
		var c, u, res *time.Time
		if err := rows.Scan(&r.ID, &r.ListingID, &r.UserID, &r.Reason, &r.Notes, &r.EvidenceURL, &c, &r.Status, &u,
			&r.ResolvedBy, &res, &r.EntityType, &r.Description, &r.ReporterEmail); err != nil {
			return nil, err
		}
		r.CreatedAt, r.UpdatedAt, r.ResolvedAt = httpx.TimePtr(c), httpx.TimePtr(u), httpx.TimePtr(res)
		out = append(out, r)
	}
	return out, rows.Err()
}

func (a *App) queryReports(w http.ResponseWriter, r *http.Request, where string, args ...any) {
	q := `SELECT ` + reportCols + ` FROM reports`
	if where != "" {
		q += ` WHERE ` + where
	}
	rows, err := a.pool.Query(r.Context(), q+` ORDER BY id DESC`, args...)
	if err != nil {
		dbError(w, r, err)
		return
	}
	rs, err := scanReports(rows)
	if err != nil {
		dbError(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusOK, rs)
}

// POST /api/reports/{listingId} - the reporter is always the signed-in user.
func (a *App) submitReport(w http.ResponseWriter, r *http.Request) {
	p := a.requireUser(w, r)
	if p == nil {
		return
	}
	var in struct {
		Reason        *string `json:"reason"`
		Notes         *string `json:"notes"`
		EvidenceURL   *string `json:"evidenceUrl"`
		Description   *string `json:"description"`
		ReporterEmail *string `json:"reporterEmail"`
		UserID        string  `json:"userId"`
	}
	if !httpx.DecodeJSON(w, r, &in) {
		return
	}
	if in.UserID != "" && in.UserID != p.ID {
		httpx.Text(w, http.StatusForbidden, "Not authorized to report as another user")
		return
	}
	if in.Reason == nil || *in.Reason == "" {
		httpx.Text(w, http.StatusBadRequest, "Reason is required. "+reasonHelp)
		return
	}
	reason := strings.ToUpper(strings.TrimSpace(*in.Reason))
	if !validReasons[reason] {
		httpx.Text(w, http.StatusBadRequest, "Invalid reason. "+reasonHelp)
		return
	}
	for _, f := range []struct {
		v    *string
		name string
		max  int
	}{{in.Notes, "notes", 500}, {in.Description, "description", 500}, {in.EvidenceURL, "evidenceUrl", 255}, {in.ReporterEmail, "reporterEmail", 255}} {
		if f.v != nil && utf8.RuneCountInString(*f.v) > f.max {
			httpx.Text(w, http.StatusBadRequest, fmt.Sprintf("%s must be at most %d characters", f.name, f.max))
			return
		}
	}
	if in.EvidenceURL != nil && *in.EvidenceURL != "" {
		if u, err := url.Parse(*in.EvidenceURL); err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" {
			httpx.Text(w, http.StatusBadRequest, "evidenceUrl must be a valid http or https URL")
			return
		}
	}
	listingID := r.PathValue("listingId")
	ctx := r.Context()
	var exists bool
	if err := a.pool.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM listings WHERE id=$1)`, listingID).Scan(&exists); err != nil {
		dbError(w, r, err)
		return
	}
	if !exists {
		httpx.Text(w, http.StatusBadRequest, "Listing not found")
		return
	}
	var dup bool
	if err := a.pool.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM reports WHERE listing_id=$1 AND user_id=$2 AND status='PENDING')`,
		listingID, p.ID).Scan(&dup); err != nil {
		dbError(w, r, err)
		return
	}
	if dup {
		httpx.Text(w, http.StatusBadRequest, "You have already reported this listing.")
		return
	}
	if _, err := a.pool.Exec(ctx, `INSERT INTO reports (listing_id, user_id, reason, notes, evidence_url, status, entity_type,
			description, reporter_email, created_at, updated_at)
		VALUES ($1,$2,$3,$4,$5,'PENDING','LISTING',$6,$7,(now() at time zone 'utc'),(now() at time zone 'utc'))`,
		listingID, p.ID, reason, in.Notes, in.EvidenceURL, in.Description, in.ReporterEmail); err != nil {
		httpx.Text(w, http.StatusInternalServerError, "Failed to submit report. Please try again.")
		return
	}
	httpx.Text(w, http.StatusOK, "Report submitted successfully.")
}

// GET /api/reports/user/{userId} - own reports (or any, for admins).
func (a *App) reportsByUser(w http.ResponseWriter, r *http.Request) {
	p := a.requireUser(w, r)
	if p == nil {
		return
	}
	uid := r.PathValue("userId")
	if uid != p.ID && !p.IsAdmin() {
		httpx.SpringError(w, r, http.StatusForbidden, "Not authorized")
		return
	}
	a.queryReports(w, r, `user_id = $1`, uid)
}

func (a *App) adminAllReports(w http.ResponseWriter, r *http.Request) {
	if a.requireAdmin(w, r) == nil {
		return
	}
	a.queryReports(w, r, "")
}

// GET /api/admin/reports?status=|reason=|listingId=
func (a *App) adminListReports(w http.ResponseWriter, r *http.Request) {
	if a.requireAdmin(w, r) == nil {
		return
	}
	q := r.URL.Query()
	switch {
	case q.Get("status") != "":
		a.queryReports(w, r, `status = $1`, strings.ToUpper(strings.TrimSpace(q.Get("status"))))
	case q.Get("reason") != "":
		reason := strings.ToUpper(strings.NewReplacer("-", "_", " ", "_").Replace(q.Get("reason")))
		if !validReasons[reason] {
			httpx.JSON(w, http.StatusBadRequest, []ReportDTO{})
			return
		}
		a.queryReports(w, r, `reason = $1`, reason)
	case !blank(q.Get("listingId")):
		a.queryReports(w, r, `listing_id = $1`, q.Get("listingId"))
	default:
		a.queryReports(w, r, "")
	}
}

// POST /api/admin/reports/{reportId}/dismiss|resolve
func (a *App) adminSetReportStatus(status, verb string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		admin := a.requireAdmin(w, r)
		if admin == nil {
			return
		}
		id, err := strconv.ParseInt(r.PathValue("reportId"), 10, 64)
		if err != nil {
			httpx.SpringError(w, r, http.StatusBadRequest, "Invalid report id")
			return
		}
		tx, err := a.pool.Begin(r.Context())
		if err != nil {
			httpx.Text(w, http.StatusInternalServerError, "Failed to update report. Please try again.")
			return
		}
		defer tx.Rollback(r.Context())
		var listingID string
		err = tx.QueryRow(r.Context(), `UPDATE reports SET status=$2, resolved_by=$3, resolved_at=(now() at time zone 'utc'),
			updated_at=(now() at time zone 'utc') WHERE id=$1 RETURNING listing_id`, id, status, admin.ID).Scan(&listingID)
		if errors.Is(err, pgx.ErrNoRows) {
			httpx.Text(w, http.StatusBadRequest, fmt.Sprintf("Report not found with ID: %d", id))
			return
		}
		if err == nil {
			// Record the decision so it shows up in the admin audit log.
			action := map[string]string{"RESOLVED": "RESOLVE", "DISMISSED": "DISMISS"}[status]
			_, err = tx.Exec(r.Context(), `INSERT INTO moderation_actions (report_id, admin_id, action, listing_id)
				VALUES ($1,$2,$3,$4)`, id, admin.ID, action, listingID)
		}
		if err == nil {
			err = tx.Commit(r.Context())
		}
		if err != nil {
			httpx.Text(w, http.StatusInternalServerError, "Failed to update report. Please try again.")
			return
		}
		httpx.Text(w, http.StatusOK, "Report "+verb+" successfully.")
	}
}

// ---------------------------------------------------------------------------
// moderation
// ---------------------------------------------------------------------------

type ModerationActionDTO struct {
	ID        int64       `json:"id"`
	ReportID  int64       `json:"reportId"`
	AdminID   string      `json:"adminId"`
	Action    string      `json:"action"`
	Notes     *string     `json:"notes"`
	ListingID *string     `json:"listingId"`
	CreatedAt *httpx.Time `json:"createdAt"`
}

func (a *App) moderationActions(w http.ResponseWriter, r *http.Request) {
	if a.requireAdmin(w, r) == nil {
		return
	}
	rows, err := a.pool.Query(r.Context(), `SELECT id, report_id, admin_id, action, notes, listing_id, created_at
		FROM moderation_actions ORDER BY id DESC`)
	if err != nil {
		dbError(w, r, err)
		return
	}
	defer rows.Close()
	out := []ModerationActionDTO{}
	for rows.Next() {
		var m ModerationActionDTO
		var c *time.Time
		if err := rows.Scan(&m.ID, &m.ReportID, &m.AdminID, &m.Action, &m.Notes, &m.ListingID, &c); err != nil {
			dbError(w, r, err)
			return
		}
		m.CreatedAt = httpx.TimePtr(c)
		out = append(out, m)
	}
	if rows.Err() != nil {
		dbError(w, r, rows.Err())
		return
	}
	httpx.JSON(w, http.StatusOK, out)
}

type moderationError struct {
	status int
	msg    string
}

func (e *moderationError) Error() string { return e.msg }

// POST /api/admin/moderation/action
//
// Actions: DISMISS, RESOLVE, WARN (-> UNDER_REVIEW), REMOVE_POSTING, and the
// three the admin UI also offers but the Java API rejected: SUSPEND (suspends
// the listing's seller and resolves), ESCALATE (-> UNDER_REVIEW) and CLOSE
// (-> RESOLVED). Everything happens in one transaction.
func (a *App) moderationAction(w http.ResponseWriter, r *http.Request) {
	admin := a.requireAdmin(w, r)
	if admin == nil {
		return
	}
	var in struct {
		ReportID  *int64  `json:"reportId"`
		ListingID *string `json:"listingId"`
		Action    string  `json:"action"`
		Notes     *string `json:"notes"`
	}
	if !httpx.DecodeJSON(w, r, &in) {
		return
	}
	if blank(in.Action) || in.ReportID == nil {
		httpx.Text(w, http.StatusBadRequest, "Invalid moderation request: reportId and action are required")
		return
	}
	if in.Notes != nil && utf8.RuneCountInString(*in.Notes) > 500 {
		httpx.Text(w, http.StatusBadRequest, "notes must be at most 500 characters")
		return
	}
	action, err := a.applyModeration(r, admin.ID, *in.ReportID, strings.ToUpper(strings.TrimSpace(in.Action)), in.ListingID, in.Notes)
	var me *moderationError
	switch {
	case errors.As(err, &me):
		httpx.Text(w, me.status, me.msg)
	case err != nil:
		dbError(w, r, err)
	default:
		a.stats.Publish()
		httpx.JSON(w, http.StatusOK, action)
	}
}

func (a *App) applyModeration(r *http.Request, adminID string, reportID int64, action string, listingOverride, notes *string) (*ModerationActionDTO, error) {
	ctx := r.Context()
	tx, err := a.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx) //nolint:errcheck

	var reportListing, reporterID string
	err = tx.QueryRow(ctx, `SELECT listing_id, user_id FROM reports WHERE id=$1 FOR UPDATE`, reportID).Scan(&reportListing, &reporterID)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, &moderationError{http.StatusNotFound, fmt.Sprintf("Report not found with ID: %d", reportID)}
	}
	if err != nil {
		return nil, err
	}

	status := ""
	auditListing := reportListing // the listing the action really touched (set below when overridden)
	switch action {
	case "DISMISS":
		status = "DISMISSED"
	case "RESOLVE", "CLOSE":
		status = "RESOLVED"
	case "WARN", "ESCALATE":
		status = "UNDER_REVIEW"
	case "SUSPEND", "REMOVE_POSTING":
		listingID := reportListing
		if listingOverride != nil && *listingOverride != "" {
			listingID = *listingOverride
		}
		auditListing = listingID
		var title, ownerID string
		err = tx.QueryRow(ctx, `SELECT title, seller_id FROM listings WHERE id=$1 FOR UPDATE`, listingID).Scan(&title, &ownerID)
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, &moderationError{http.StatusNotFound, "Listing not found with ID: " + listingID}
		}
		if err != nil {
			return nil, err
		}
		if action == "SUSPEND" {
			if ownerID == adminID {
				return nil, &moderationError{http.StatusBadRequest, "Admins cannot suspend themselves"}
			}
			if _, err := tx.Exec(ctx, `UPDATE users SET suspended=true, suspended_at=(now() at time zone 'utc'),
				updated_at=(now() at time zone 'utc') WHERE id=$1`, ownerID); err != nil {
				return nil, err
			}
			status = "RESOLVED"
			break
		}
		var reporterExists bool
		if err := tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM users WHERE id=$1)`, reporterID).Scan(&reporterExists); err != nil {
			return nil, err
		}
		if !reporterExists {
			return nil, &moderationError{http.StatusNotFound, "Reporter user not found with ID: " + reporterID}
		}
		if _, err := tx.Exec(ctx, `UPDATE listings SET status='DELETED', updated_at=(now() at time zone 'utc') WHERE id=$1`, listingID); err != nil {
			return nil, err
		}
		for _, m := range []struct{ to, text string }{
			{ownerID, `Your listing "` + title + `" has been deleted. Please reach out to admin@sjsu.edu for further clarification.`},
			{reporterID, fmt.Sprintf(`Your report #%d on listing "%s" has been resolved by admin.`, reportID, title)},
		} {
			if _, err := tx.Exec(ctx, `INSERT INTO messages (id, content, is_read, sender_id, receiver_id, listing_id, created_at)
				VALUES ($1,$2,false,$3,$4,$5,(now() at time zone 'utc'))`, newID(), m.text, adminID, m.to, listingID); err != nil {
				return nil, err
			}
		}
		status = "RESOLVED"
		action = "REMOVE_POSTING"
	default:
		return nil, &moderationError{http.StatusBadRequest, "Invalid action type: " + action}
	}

	if _, err := tx.Exec(ctx, `UPDATE reports SET status=$2, resolved_by=$3, resolved_at=(now() at time zone 'utc'),
		updated_at=(now() at time zone 'utc') WHERE id=$1`, reportID, status, adminID); err != nil {
		return nil, err
	}
	var out ModerationActionDTO
	var created *time.Time
	if err := tx.QueryRow(ctx, `INSERT INTO moderation_actions (report_id, admin_id, action, notes, listing_id, created_at)
		VALUES ($1,$2,$3,$4,$5,(now() at time zone 'utc')) RETURNING id, report_id, admin_id, action, notes, listing_id, created_at`,
		reportID, adminID, action, notes, auditListing).Scan(&out.ID, &out.ReportID, &out.AdminID, &out.Action, &out.Notes, &out.ListingID, &created); err != nil {
		return nil, err
	}
	out.CreatedAt = httpx.TimePtr(created)
	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return &out, nil
}
