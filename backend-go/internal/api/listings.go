package api

import (
	"context"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"mime/multipart"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/itsrenuka22/campusmarketplace/backend-go/internal/auth"
	"github.com/itsrenuka22/campusmarketplace/backend-go/internal/httpx"
	"github.com/jackc/pgx/v5"
)

// ListingDTO mirrors the Java ListingDto.
type ListingDTO struct {
	ID          string        `json:"id"`
	Title       string        `json:"title"`
	Description *string       `json:"description"`
	Price       httpx.Decimal `json:"price"`
	Category    string        `json:"category"`
	Condition   string        `json:"condition"`
	Location    string        `json:"location"`
	Status      string        `json:"status"`
	CreatedAt   *httpx.Time   `json:"createdAt"`
	UpdatedAt   *httpx.Time   `json:"updatedAt"`
	Seller      *UserDTO      `json:"seller"`
	SellerID    *string       `json:"sellerId"`
	ImageURLs   []string      `json:"imageUrls"`
	ViewCount   int64         `json:"viewCount"`
}

const listingSelect = `
SELECT l.id, l.title, l.description, l.price::text, l.category, l.condition, l.location, COALESCE(l.status,'ACTIVE'),
       l.created_at, l.updated_at, COALESCE(l.view_count,0),
       u.id, u.username, u.full_name, u.email, u.created_at, u.profile_image_url, u.is_verified
FROM listings l JOIN users u ON u.id = l.seller_id`

// visible: a listing is shown publicly only while its seller is neither
// suspended nor deleted.
const sellerVisible = `(u.suspended = false OR u.suspended IS NULL) AND (u.deleted = false OR u.deleted IS NULL)`

type listingRow struct {
	dto         ListingDTO
	sellerEmail string
}

func scanListings(rows pgx.Rows) ([]listingRow, error) {
	defer rows.Close()
	var out []listingRow
	for rows.Next() {
		var l ListingDTO
		var price string
		var created, updated *time.Time
		var s UserDTO
		var email string
		var sCreated *time.Time
		if err := rows.Scan(&l.ID, &l.Title, &l.Description, &price, &l.Category, &l.Condition, &l.Location, &l.Status,
			&created, &updated, &l.ViewCount,
			&s.ID, &s.Username, &s.FullName, &email, &sCreated, &s.ProfileImageURL, &s.IsVerified); err != nil {
			return nil, err
		}
		l.Price = httpx.Decimal(price)
		l.CreatedAt, l.UpdatedAt = httpx.TimePtr(created), httpx.TimePtr(updated)
		s.CreatedAt = httpx.TimePtr(sCreated)
		sid := s.ID
		l.SellerID = &sid
		l.Seller = &s
		out = append(out, listingRow{dto: l, sellerEmail: email})
	}
	return out, rows.Err()
}

// finish attaches image URLs (one query for all listings, not one per listing)
// and decides whether the seller's email is visible to the caller.
func (a *App) finish(ctx context.Context, rows []listingRow, viewer *auth.Principal) ([]ListingDTO, error) {
	out := make([]ListingDTO, 0, len(rows))
	if len(rows) == 0 {
		return out, nil
	}
	ids := make([]string, len(rows))
	for i, r := range rows {
		ids[i] = r.dto.ID
	}
	imgs := map[string][]string{}
	ir, err := a.pool.Query(ctx, `SELECT listing_id, image_url FROM listing_images WHERE listing_id = ANY($1)
		ORDER BY listing_id, display_order, id`, ids)
	if err != nil {
		return nil, err
	}
	for ir.Next() {
		var lid, url string
		if err := ir.Scan(&lid, &url); err != nil {
			ir.Close()
			return nil, err
		}
		imgs[lid] = append(imgs[lid], url)
	}
	ir.Close()
	if ir.Err() != nil {
		return nil, ir.Err()
	}
	for _, r := range rows {
		d := r.dto
		if v := imgs[d.ID]; len(v) > 0 {
			d.ImageURLs = v
		}
		// The seller's email is only shown to the seller themself and to admins.
		if viewer != nil && (viewer.ID == d.Seller.ID || viewer.IsAdmin()) {
			e := r.sellerEmail
			d.Seller.Email = &e
		}
		out = append(out, d)
	}
	return out, nil
}

func (a *App) listingByID(ctx context.Context, id string, viewer *auth.Principal) (*ListingDTO, error) {
	rows, err := a.pool.Query(ctx, listingSelect+` WHERE l.id = $1`, id)
	if err != nil {
		return nil, err
	}
	rs, err := scanListings(rows)
	if err != nil {
		return nil, err
	}
	if len(rs) == 0 {
		return nil, nil
	}
	out, err := a.finish(ctx, rs, viewer)
	if err != nil {
		return nil, err
	}
	return &out[0], nil
}

// pagedListings runs `where` (a fragment over aliases l/u) with ORDER BY newest
// first and wraps the result in a Spring-style page.
func (a *App) pagedListings(w http.ResponseWriter, r *http.Request, where string, args []any, defSize int) {
	page, size, ok := pageParams(w, r, defSize)
	if !ok {
		return
	}
	var total int64
	if err := a.pool.QueryRow(r.Context(), `SELECT count(*) FROM listings l JOIN users u ON u.id = l.seller_id WHERE `+where, args...).Scan(&total); err != nil {
		dbError(w, r, err)
		return
	}
	n := len(args)
	q := fmt.Sprintf(`%s WHERE %s ORDER BY l.created_at DESC, l.id LIMIT $%d OFFSET $%d`, listingSelect, where, n+1, n+2)
	rows, err := a.pool.Query(r.Context(), q, append(append([]any{}, args...), size, page*size)...)
	if err != nil {
		dbError(w, r, err)
		return
	}
	rs, err := scanListings(rows)
	if err != nil {
		dbError(w, r, err)
		return
	}
	list, err := a.finish(r.Context(), rs, auth.From(r.Context()))
	if err != nil {
		dbError(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusOK, httpx.NewPage(list, len(list), page, size, total))
}

// ---------------------------------------------------------------------------
// reads
// ---------------------------------------------------------------------------

// visibleTo reports whether the caller may see this listing. Removed listings
// and listings of suspended or deleted sellers are visible only to their owner
// and to admins; for everyone else they look like they do not exist. Unknown
// ids are reported as visible so the caller's own 404 handling applies.
func (a *App) visibleTo(ctx context.Context, id string, p *auth.Principal) (bool, error) {
	var hidden bool
	var sellerID string
	err := a.pool.QueryRow(ctx, `SELECT l.status = 'DELETED' OR COALESCE(u.suspended,false) OR COALESCE(u.deleted,false), l.seller_id
		FROM listings l JOIN users u ON u.id = l.seller_id WHERE l.id = $1`, id).Scan(&hidden, &sellerID)
	if errors.Is(err, pgx.ErrNoRows) {
		return true, nil
	}
	if err != nil {
		return false, err
	}
	return !hidden || (p != nil && (p.IsAdmin() || p.ID == sellerID)), nil
}

func (a *App) getListing(w http.ResponseWriter, r *http.Request) {
	ok, err := a.visibleTo(r.Context(), r.PathValue("id"), auth.From(r.Context()))
	if err != nil {
		dbError(w, r, err)
		return
	}
	if !ok {
		w.WriteHeader(http.StatusNotFound)
		return
	}
	l, err := a.listingByID(r.Context(), r.PathValue("id"), auth.From(r.Context()))
	if err != nil {
		dbError(w, r, err)
		return
	}
	if l == nil {
		w.WriteHeader(http.StatusNotFound)
		return
	}
	httpx.JSON(w, http.StatusOK, l)
}

func (a *App) listListings(w http.ResponseWriter, r *http.Request) {
	includeSold := r.URL.Query().Get("includeSold") == "true"
	if includeSold {
		a.pagedListings(w, r, `l.status <> 'DELETED' AND `+sellerVisible, nil, 20)
		return
	}
	a.pagedListings(w, r, `l.status = 'ACTIVE' AND `+sellerVisible, nil, 20)
}

func (a *App) listingsBySeller(w http.ResponseWriter, r *http.Request) {
	sid := r.PathValue("sellerId")
	where := `l.seller_id = $1 AND l.status <> 'DELETED'`
	if p := auth.From(r.Context()); p == nil || (p.ID != sid && !p.IsAdmin()) {
		where += ` AND ` + sellerVisible // a suspended or deleted seller's items are hidden from others
	}
	a.pagedListings(w, r, where, []any{sid}, 20)
}

func (a *App) listingsByCategory(w http.ResponseWriter, r *http.Request) {
	a.pagedListings(w, r, `l.category = $1 AND l.status <> 'DELETED' AND `+sellerVisible, []any{r.PathValue("category")}, 20)
}

func (a *App) searchListings(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	where := `l.status = 'ACTIVE' AND ` + sellerVisible
	var args []any
	add := func(cond string, v any) {
		args = append(args, v)
		where += fmt.Sprintf(" AND "+cond, len(args))
	}
	if t := q.Get("title"); t != "" {
		add(`l.title ILIKE $%d ESCAPE '\'`, likePattern(t))
	}
	if c := q.Get("category"); c != "" {
		add(`l.category = $%d`, c)
	}
	for _, p := range []struct{ name, op string }{{"minPrice", ">="}, {"maxPrice", "<="}} {
		if v := q.Get(p.name); v != "" {
			if _, err := strconv.ParseFloat(v, 64); err != nil {
				httpx.SpringError(w, r, http.StatusBadRequest, "Invalid "+p.name+" parameter")
				return
			}
			add(`l.price `+p.op+` $%d::text::numeric`, v)
		}
	}
	a.pagedListings(w, r, where, args, 20)
}

func (a *App) searchListingsText(w http.ResponseWriter, r *http.Request) {
	query := r.URL.Query().Get("query")
	if query == "" {
		httpx.SpringError(w, r, http.StatusBadRequest, "Required parameter 'query' is not present")
		return
	}
	a.pagedListings(w, r, `(l.title ILIKE $1 ESCAPE '\' OR l.description ILIKE $1 ESCAPE '\') AND l.status = 'ACTIVE' AND `+sellerVisible,
		[]any{likePattern(query)}, 20)
}

func (a *App) featuredListings(w http.ResponseWriter, r *http.Request) {
	rows, err := a.pool.Query(r.Context(), listingSelect+` WHERE l.status = 'ACTIVE' AND `+sellerVisible+
		` ORDER BY l.created_at DESC, l.id LIMIT 10`)
	if err != nil {
		dbError(w, r, err)
		return
	}
	a.writeListingList(w, r, rows)
}

func (a *App) writeListingList(w http.ResponseWriter, r *http.Request, rows pgx.Rows) {
	rs, err := scanListings(rows)
	if err != nil {
		dbError(w, r, err)
		return
	}
	list, err := a.finish(r.Context(), rs, auth.From(r.Context()))
	if err != nil {
		dbError(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusOK, list)
}

func (a *App) adminRecentListings(w http.ResponseWriter, r *http.Request) {
	if a.requireAdmin(w, r) == nil {
		return
	}
	limit := 5
	if v := r.URL.Query().Get("limit"); v != "" {
		n, err := strconv.Atoi(v)
		if err != nil {
			httpx.SpringError(w, r, http.StatusBadRequest, "Invalid limit parameter")
			return
		}
		if n > 0 && n <= 100 {
			limit = n
		} else if n > 100 {
			limit = 100
		}
	}
	rows, err := a.pool.Query(r.Context(), listingSelect+` ORDER BY l.created_at DESC, l.id LIMIT $1`, limit)
	if err != nil {
		dbError(w, r, err)
		return
	}
	a.writeListingList(w, r, rows)
}

func (a *App) adminAllListings(w http.ResponseWriter, r *http.Request) {
	if a.requireAdmin(w, r) == nil {
		return
	}
	a.pagedListings(w, r, `TRUE`, nil, 50)
}

// ---------------------------------------------------------------------------
// writes
// ---------------------------------------------------------------------------

type listingInput struct {
	Title       string        `json:"title"`
	Description *string       `json:"description"`
	Price       httpx.Decimal `json:"price"`
	Category    string        `json:"category"`
	Condition   string        `json:"condition"`
	Location    string        `json:"location"`
	ImageURLs   []string      `json:"imageUrls"`
}

func (in *listingInput) validate() []string {
	var errs []string
	if blank(in.Title) {
		errs = append(errs, "title must not be blank")
	} else if utf8.RuneCountInString(in.Title) > 200 {
		errs = append(errs, "title size must be at most 200")
	}
	if in.Description != nil && utf8.RuneCountInString(*in.Description) > 2000 {
		errs = append(errs, "description size must be at most 2000")
	}
	if in.Price == "" {
		errs = append(errs, "price must not be null")
	} else if strings.HasPrefix(string(in.Price), "-") {
		errs = append(errs, "price must be greater than or equal to 0.0")
	}
	if blank(in.Category) {
		errs = append(errs, "category must not be blank")
	} else if utf8.RuneCountInString(in.Category) > 50 {
		errs = append(errs, "category size must be at most 50")
	}
	if blank(in.Condition) {
		errs = append(errs, "condition must not be blank")
	} else if utf8.RuneCountInString(in.Condition) > 20 {
		errs = append(errs, "condition size must be at most 20")
	}
	if blank(in.Location) {
		errs = append(errs, "location must not be blank")
	} else if utf8.RuneCountInString(in.Location) > 100 {
		errs = append(errs, "location size must be at most 100")
	}
	return errs
}

// checkSeller applies the account-state rules for creating a listing.
func checkSeller(p *auth.Principal) string {
	if p.Suspended {
		return "Your account has been suspended. You cannot create listings."
	}
	if p.Deleted {
		return "Your account has been deleted. You cannot create listings."
	}
	return ""
}

func (a *App) createListing(w http.ResponseWriter, r *http.Request) {
	p := auth.From(r.Context())
	if p == nil {
		httpx.Text(w, http.StatusBadRequest, "Authentication required to create listing")
		return
	}
	var in listingInput
	if !httpx.DecodeJSON(w, r, &in) {
		return
	}
	if errs := in.validate(); len(errs) > 0 {
		validationFailed(w, errs)
		return
	}
	// Image URLs sent by the client must point at our own upload area.
	for _, u := range in.ImageURLs {
		if !strings.HasPrefix(u, "/uploads/") && !strings.HasPrefix(u, "/api/listings/images/") {
			httpx.Text(w, http.StatusBadRequest, "Invalid image URL")
			return
		}
	}
	a.insertListing(w, r, p, &in)
}

// insertListing creates the listing and answers the request. It returns false if it
// failed (the error response is already written) so callers can undo side effects.
func (a *App) insertListing(w http.ResponseWriter, r *http.Request, p *auth.Principal, in *listingInput) bool {
	if msg := checkSeller(p); msg != "" {
		httpx.Text(w, http.StatusBadRequest, msg)
		return false
	}
	ctx := r.Context()
	id := newID()
	tx, err := a.pool.Begin(ctx)
	if err != nil {
		dbError(w, r, err)
		return false
	}
	defer tx.Rollback(ctx) //nolint:errcheck
	if _, err := tx.Exec(ctx, `INSERT INTO listings (id, title, description, price, category, condition, location, status,
			seller_id, created_at, updated_at, view_count)
		VALUES ($1,$2,$3,$4::text::numeric,$5,$6,$7,'ACTIVE',$8,(now() at time zone 'utc'),(now() at time zone 'utc'),0)`,
		id, in.Title, in.Description, string(in.Price), in.Category, in.Condition, in.Location, p.ID); err != nil {
		var fk interface{ SQLState() string }
		if errors.As(err, &fk) && fk.SQLState() == "23503" {
			httpx.Text(w, http.StatusBadRequest, "Seller not found")
			return false
		}
		dbError(w, r, err)
		return false
	}
	order := 0
	for _, u := range in.ImageURLs {
		if blank(u) {
			continue
		}
		if _, err := tx.Exec(ctx, `INSERT INTO listing_images (id, image_url, is_primary, display_order, listing_id)
			VALUES ($1,$2,$3,$4,$5)`, newID(), u, order == 0, order, id); err != nil {
			dbError(w, r, err)
			return false
		}
		order++
	}
	if err := tx.Commit(ctx); err != nil {
		dbError(w, r, err)
		return false
	}
	a.stats.Publish()
	l, err := a.listingByID(ctx, id, p)
	if err != nil || l == nil {
		dbError(w, r, err)
		return true // the listing itself was saved, so its files must stay
	}
	httpx.JSON(w, http.StatusOK, l)
	return true
}

// allowedImageTypes maps sniffed content types to the extension we store.
var allowedImageTypes = map[string]string{
	"image/jpeg": ".jpg",
	"image/png":  ".png",
	"image/gif":  ".gif",
	"image/webp": ".webp",
}

func (a *App) createListingWithImages(w http.ResponseWriter, r *http.Request) {
	p := auth.From(r.Context())
	if p == nil {
		httpx.Text(w, http.StatusBadRequest, "Authentication required to create listing")
		return
	}
	if msg := checkSeller(p); msg != "" {
		httpx.Text(w, http.StatusBadRequest, msg)
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, a.cfg.MaxRequestSize+(1<<20))
	if err := r.ParseMultipartForm(8 << 20); err != nil {
		var mbe *http.MaxBytesError
		if errors.As(err, &mbe) {
			httpx.Text(w, http.StatusRequestEntityTooLarge, "Error creating listing: upload too large")
			return
		}
		httpx.Text(w, http.StatusBadRequest, "Error creating listing: "+err.Error())
		return
	}
	defer r.MultipartForm.RemoveAll() //nolint:errcheck

	in := listingInput{
		Title: r.FormValue("title"), Category: r.FormValue("category"),
		Condition: r.FormValue("condition"), Location: r.FormValue("location"),
	}
	if d := r.FormValue("description"); d != "" || r.MultipartForm.Value["description"] != nil {
		in.Description = &d
	}
	priceStr := strings.TrimSpace(r.FormValue("price"))
	if priceStr == "" {
		httpx.Text(w, http.StatusBadRequest, "Error creating listing: Required parameter 'price' is not present")
		return
	}
	if err := in.Price.UnmarshalJSON([]byte(priceStr)); err != nil {
		httpx.Text(w, http.StatusBadRequest, "Error creating listing: invalid price")
		return
	}
	if errs := in.validate(); len(errs) > 0 {
		httpx.Text(w, http.StatusBadRequest, "Error creating listing: Validation failed: "+strings.Join(errs, "; "))
		return
	}

	files := r.MultipartForm.File["files"]
	var saved []string
	cleanup := func() {
		for _, u := range saved {
			_ = os.Remove(filepath.Join(a.cfg.UploadDir, strings.TrimPrefix(u, "/uploads/")))
		}
	}
	for _, fh := range files {
		if fh.Size == 0 {
			continue
		}
		if fh.Size > a.cfg.MaxFileSize {
			cleanup()
			httpx.Text(w, http.StatusBadRequest, "Error creating listing: file too large (max "+strconv.FormatInt(a.cfg.MaxFileSize>>20, 10)+" MB)")
			return
		}
		url, err := a.storeImage(fh)
		if err != nil {
			cleanup()
			httpx.Text(w, http.StatusBadRequest, "Error creating listing: "+err.Error())
			return
		}
		saved = append(saved, url)
	}
	in.ImageURLs = saved
	if !a.insertListing(w, r, p, &in) {
		cleanup() // don't leave files behind for a listing that was never saved
	}
}

// storeImage verifies the file really is an image (by content, not by the
// client-supplied name) and saves it as <uuid><ext>. Returns "/uploads/<name>".
func (a *App) storeImage(fh *multipart.FileHeader) (string, error) {
	f, err := fh.Open()
	if err != nil {
		return "", errors.New("could not read upload")
	}
	defer f.Close()
	head := make([]byte, 512)
	n, _ := io.ReadFull(f, head)
	ext, ok := allowedImageTypes[http.DetectContentType(head[:n])]
	if !ok {
		return "", errors.New("only JPEG, PNG, GIF and WebP images are allowed")
	}
	if _, err := f.Seek(0, io.SeekStart); err != nil {
		return "", errors.New("could not read upload")
	}
	if err := os.MkdirAll(a.cfg.UploadDir, 0o755); err != nil {
		slog.Error("create upload dir", "error", err)
		return "", errors.New("could not store upload")
	}
	name := newID() + ext
	dst, err := os.OpenFile(filepath.Join(a.cfg.UploadDir, name), os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o644)
	if err != nil {
		slog.Error("create upload file", "error", err)
		return "", errors.New("could not store upload")
	}
	if _, err := io.Copy(dst, f); err != nil {
		dst.Close()
		_ = os.Remove(dst.Name())
		return "", errors.New("could not store upload")
	}
	if err := dst.Close(); err != nil {
		return "", errors.New("could not store upload")
	}
	return "/uploads/" + name, nil
}

func (a *App) updateListing(w http.ResponseWriter, r *http.Request) {
	p := a.requireUser(w, r)
	if p == nil {
		return
	}
	var in listingInput
	if !httpx.DecodeJSON(w, r, &in) {
		return
	}
	if errs := in.validate(); len(errs) > 0 {
		validationFailed(w, errs)
		return
	}
	id := r.PathValue("id")
	tag, err := a.pool.Exec(r.Context(), `UPDATE listings SET title=$2, description=$3, price=$4::text::numeric, category=$5,
			condition=$6, location=$7, updated_at=(now() at time zone 'utc')
		WHERE id=$1 AND seller_id=$8`, id, in.Title, in.Description, string(in.Price), in.Category, in.Condition, in.Location, p.ID)
	if err != nil {
		dbError(w, r, err)
		return
	}
	if tag.RowsAffected() == 0 {
		a.listingWriteDenied(w, r, id, "Not authorized to update this listing")
		return
	}
	l, err := a.listingByID(r.Context(), id, p)
	if err != nil || l == nil {
		dbError(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusOK, l)
}

// listingWriteDenied explains why an owner-only UPDATE touched no row.
func (a *App) listingWriteDenied(w http.ResponseWriter, r *http.Request, id, notOwner string) {
	var exists bool
	if err := a.pool.QueryRow(r.Context(), `SELECT EXISTS(SELECT 1 FROM listings WHERE id=$1)`, id).Scan(&exists); err != nil {
		dbError(w, r, err)
		return
	}
	if !exists {
		httpx.Text(w, http.StatusBadRequest, "Listing not found")
		return
	}
	httpx.Text(w, http.StatusBadRequest, notOwner)
}

func (a *App) deleteListing(w http.ResponseWriter, r *http.Request) {
	p := a.requireUser(w, r)
	if p == nil {
		return
	}
	id := r.PathValue("id")
	tag, err := a.pool.Exec(r.Context(), `UPDATE listings SET status='DELETED', updated_at=(now() at time zone 'utc')
		WHERE id=$1 AND seller_id=$2`, id, p.ID)
	if err != nil {
		dbError(w, r, err)
		return
	}
	if tag.RowsAffected() == 0 {
		a.listingWriteDenied(w, r, id, "Not authorized to delete this listing")
		return
	}
	a.stats.Publish()
	httpx.OK(w)
}

func (a *App) markListing(status string) http.HandlerFunc {
	deny := "Not authorized to mark this listing as sold"
	if status == "ACTIVE" {
		deny = "Not authorized to mark this listing as active"
	}
	return func(w http.ResponseWriter, r *http.Request) {
		p := a.requireUser(w, r)
		if p == nil {
			return
		}
		id := r.PathValue("id")
		tag, err := a.pool.Exec(r.Context(), `UPDATE listings SET status=$3, updated_at=(now() at time zone 'utc')
			WHERE id=$1 AND seller_id=$2 AND status <> 'DELETED'`, id, p.ID, status)
		if err != nil {
			dbError(w, r, err)
			return
		}
		if tag.RowsAffected() == 0 {
			a.listingWriteDenied(w, r, id, deny)
			return
		}
		a.stats.Publish()
		l, err := a.listingByID(r.Context(), id, p)
		if err != nil || l == nil {
			dbError(w, r, err)
			return
		}
		httpx.JSON(w, http.StatusOK, l)
	}
}

// adminDeleteListing is shared by the two admin delete routes the client uses
// (/admin/listings/{id} and the original /admin/reports/listings/{id}).
func (a *App) adminDeleteListing(w http.ResponseWriter, r *http.Request) {
	if a.requireAdmin(w, r) == nil {
		return
	}
	tag, err := a.pool.Exec(r.Context(), `UPDATE listings SET status='DELETED', updated_at=(now() at time zone 'utc') WHERE id=$1`, r.PathValue("id"))
	if err != nil {
		dbError(w, r, err)
		return
	}
	if tag.RowsAffected() == 0 {
		httpx.Text(w, http.StatusBadRequest, "Listing not found")
		return
	}
	a.stats.Publish()
	httpx.Text(w, http.StatusOK, "Listing deleted by admin")
}

// ---------------------------------------------------------------------------
// views
// ---------------------------------------------------------------------------

// recordView counts one view per signed-in user, or per IP address for
// anonymous visitors. Uniqueness is enforced by partial unique indexes, and
// the counter is incremented atomically in SQL (the Java version did a
// read-modify-write and could lose updates).
func (a *App) recordView(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	ctx := r.Context()
	p := auth.From(ctx)

	ok, err := a.visibleTo(ctx, id, p)
	if err != nil {
		dbError(w, r, err)
		return
	}
	if !ok {
		w.WriteHeader(http.StatusNotFound)
		return
	}
	var exists bool
	if err := a.pool.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM listings WHERE id=$1)`, id).Scan(&exists); err != nil {
		dbError(w, r, err)
		return
	}
	if exists {
		var tag int64
		var err error
		if p != nil && !p.Deleted {
			tag, err = a.insertView(ctx, id, &p.ID, nil)
		} else if ip := httpx.ClientIP(r); ip != "" {
			tag, err = a.insertView(ctx, id, nil, &ip)
		}
		if err != nil {
			slog.Error("record view", "error", err)
			httpx.Text(w, http.StatusInternalServerError, "Error recording view")
			return
		}
		_ = tag
	}
	l, err := a.listingByID(ctx, id, p)
	if err != nil {
		dbError(w, r, err)
		return
	}
	if l == nil {
		w.WriteHeader(http.StatusNotFound)
		return
	}
	httpx.JSON(w, http.StatusOK, l)
}

func (a *App) insertView(ctx context.Context, listingID string, userID, ip *string) (int64, error) {
	tx, err := a.pool.Begin(ctx)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback(ctx) //nolint:errcheck
	tag, err := tx.Exec(ctx, `INSERT INTO listing_views (listing_id, user_id, ip_address, viewed_at)
		VALUES ($1,$2,$3,(now() at time zone 'utc')) ON CONFLICT DO NOTHING`, listingID, userID, ip)
	if err != nil {
		return 0, err
	}
	if tag.RowsAffected() == 1 {
		if _, err := tx.Exec(ctx, `UPDATE listings SET view_count = COALESCE(view_count,0) + 1 WHERE id=$1`, listingID); err != nil {
			return 0, err
		}
	}
	return tag.RowsAffected(), tx.Commit(ctx)
}

// ---------------------------------------------------------------------------
// image serving
// ---------------------------------------------------------------------------

var imageTypesByExt = map[string]string{
	".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".gif": "image/gif", ".webp": "image/webp",
}

// serveImage streams a stored upload. The filename must be a plain file name
// (no path separators), the file must live inside the upload directory, and
// only real image types are served inline.
func (a *App) serveImage(w http.ResponseWriter, r *http.Request) {
	name := r.PathValue("filename")
	if name == "" || name != filepath.Base(name) || strings.ContainsAny(name, `/\`) || strings.HasPrefix(name, ".") {
		httpx.SpringError(w, r, http.StatusBadRequest, "")
		return
	}
	ct, ok := imageTypesByExt[strings.ToLower(filepath.Ext(name))]
	if !ok {
		w.WriteHeader(http.StatusNotFound)
		return
	}
	f, err := os.Open(filepath.Join(a.cfg.UploadDir, name))
	if err != nil {
		w.WriteHeader(http.StatusNotFound)
		return
	}
	defer f.Close()
	st, err := f.Stat()
	if err != nil || !st.Mode().IsRegular() {
		w.WriteHeader(http.StatusNotFound)
		return
	}
	h := w.Header()
	h.Set("Content-Type", ct)
	h.Set("Content-Disposition", `inline; filename="`+name+`"`)
	h.Set("Cache-Control", "public, max-age=86400")
	h.Del("Pragma")
	h.Del("Expires")
	http.ServeContent(w, r, name, st.ModTime(), f)
}
