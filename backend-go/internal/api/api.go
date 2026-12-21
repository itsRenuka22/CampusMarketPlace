// Package api contains the HTTP handlers for the marketplace REST API.
package api

import (
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/itsrenuka22/campusmarketplace/backend-go/internal/auth"
	"github.com/itsrenuka22/campusmarketplace/backend-go/internal/config"
	"github.com/itsrenuka22/campusmarketplace/backend-go/internal/httpx"
	"github.com/jackc/pgx/v5/pgxpool"
)

type App struct {
	cfg   *config.Config
	pool  *pgxpool.Pool
	auth  *auth.Service
	stats *StatsHub
}

func New(cfg *config.Config, pool *pgxpool.Pool, a *auth.Service) *App {
	return &App{cfg: cfg, pool: pool, auth: a, stats: newStatsHub(pool)}
}

// Close stops background goroutines.
func (a *App) Close() { a.stats.Close() }

// Register wires every route onto mux. Patterns use Go 1.22 method+wildcard
// syntax; exact paths win over wildcards, so /users/check-email is not
// swallowed by /users/{id}.
func (a *App) Register(mux *http.ServeMux) {
	limiter := httpx.NewRateLimiter(30, time.Minute)

	// users
	mux.HandleFunc("POST /api/users/login", limiter.Wrap(a.login))
	mux.HandleFunc("POST /api/users/register", limiter.Wrap(a.register))
	mux.HandleFunc("GET /api/users/check-username", a.checkUsername)
	mux.HandleFunc("GET /api/users/check-email", a.checkEmail)
	mux.HandleFunc("GET /api/users/username/{username}", a.getUserByUsername)
	mux.HandleFunc("GET /api/users/{id}", a.getUser)
	mux.HandleFunc("GET /api/users", a.listUsers)
	mux.HandleFunc("PUT /api/users/{id}", a.updateUser)
	mux.HandleFunc("DELETE /api/users/{id}", a.deleteUser)

	// admin: users / listings
	mux.HandleFunc("GET /api/admin/users", a.adminListUsers)
	mux.HandleFunc("GET /api/admin/users/recent", a.adminRecentUsers)
	mux.HandleFunc("PUT /api/admin/users/{id}/suspend", a.adminSuspendUser)
	mux.HandleFunc("PATCH /api/admin/users/{id}/status", a.adminSuspendUser)
	mux.HandleFunc("DELETE /api/admin/users/{id}", a.adminDeleteUser)
	mux.HandleFunc("GET /api/admin/listings/recent", a.adminRecentListings)
	mux.HandleFunc("GET /api/admin/listings/all", a.adminAllListings)
	mux.HandleFunc("DELETE /api/admin/listings/{id}", a.adminDeleteListing)

	// listings
	mux.HandleFunc("POST /api/listings", a.createListing)
	mux.HandleFunc("POST /api/listings/with-images", a.createListingWithImages)
	mux.HandleFunc("GET /api/listings", a.listListings)
	mux.HandleFunc("GET /api/listings/search", a.searchListings)
	mux.HandleFunc("GET /api/listings/search/text", a.searchListingsText)
	mux.HandleFunc("GET /api/listings/featured", a.featuredListings)
	mux.HandleFunc("GET /api/listings/seller/{sellerId}", a.listingsBySeller)
	mux.HandleFunc("GET /api/listings/category/{category}", a.listingsByCategory)
	mux.HandleFunc("GET /api/listings/images/{filename}", a.serveImage)
	mux.HandleFunc("GET /api/listings/{id}", a.getListing)
	mux.HandleFunc("POST /api/listings/{id}/view", a.recordView)
	mux.HandleFunc("PUT /api/listings/{id}", a.updateListing)
	mux.HandleFunc("DELETE /api/listings/{id}", a.deleteListing)
	mux.HandleFunc("PUT /api/listings/{id}/sold", a.markListing("SOLD"))
	mux.HandleFunc("PUT /api/listings/{id}/active", a.markListing("ACTIVE"))

	// messages
	mux.HandleFunc("POST /api/messages", a.sendMessage)
	mux.HandleFunc("GET /api/messages/conversations", a.conversations)
	mux.HandleFunc("GET /api/messages/conversation/{conversationId}", a.conversationMessages)
	mux.HandleFunc("PUT /api/messages/conversation/{conversationId}/read", a.markConversationRead)
	mux.HandleFunc("GET /api/messages/user/{userId}", a.messagesWithUser)
	mux.HandleFunc("PUT /api/messages/{messageId}/read", a.markMessageRead)

	// reports & moderation
	mux.HandleFunc("POST /api/reports/{listingId}", a.submitReport)
	mux.HandleFunc("GET /api/reports/user/{userId}", a.reportsByUser)
	mux.HandleFunc("GET /api/admin/reports", a.adminListReports)
	mux.HandleFunc("GET /api/admin/reports/all", a.adminAllReports)
	mux.HandleFunc("POST /api/admin/reports/{reportId}/dismiss", a.adminSetReportStatus("DISMISSED", "dismissed"))
	mux.HandleFunc("POST /api/admin/reports/{reportId}/resolve", a.adminSetReportStatus("RESOLVED", "resolved"))
	mux.HandleFunc("DELETE /api/admin/reports/listings/{id}", a.adminDeleteListing)
	mux.HandleFunc("GET /api/admin/moderation/actions", a.moderationActions)
	mux.HandleFunc("GET /api/admin/moderation/reports", a.adminAllReports)
	mux.HandleFunc("POST /api/admin/moderation/action", a.moderationAction)

	// settings
	mux.HandleFunc("GET /api/admin/settings", a.settingsAll)
	mux.HandleFunc("GET /api/admin/settings/audit", a.settingsAudit)
	mux.HandleFunc("PATCH /api/admin/settings/batch", a.settingsBatch)
	mux.HandleFunc("GET /api/admin/settings/{key}", a.settingsGet)
	mux.HandleFunc("PUT /api/admin/settings/{key}", a.settingsPut)

	// stats
	mux.HandleFunc("GET /api/admin/stats", a.statsHandler)
	mux.HandleFunc("GET /api/admin/stats/dashboard/stats", a.statsHandler)
	mux.HandleFunc("GET /api/admin/stats/dashboard/stats/stream", a.statsStream)
	mux.HandleFunc("GET /api/admin/dashboard/stats/stream", a.statsStream) // path the React client actually opens
	mux.HandleFunc("GET /api/admin/stats/users/count", a.userCount)
}

// ---------------------------------------------------------------------------
// auth helpers
// ---------------------------------------------------------------------------

// requireUser answers 401 for anonymous callers and 403 for deleted accounts.
func (a *App) requireUser(w http.ResponseWriter, r *http.Request) *auth.Principal {
	p := auth.From(r.Context())
	if p == nil {
		httpx.SpringError(w, r, http.StatusUnauthorized, "Authentication required")
		return nil
	}
	if p.Deleted {
		httpx.Text(w, http.StatusForbidden, "Your account has been deleted, you cannot access the application")
		return nil
	}
	return p
}

func (a *App) requireAdmin(w http.ResponseWriter, r *http.Request) *auth.Principal {
	p := a.requireUser(w, r)
	if p == nil {
		return nil
	}
	if !p.IsAdmin() {
		httpx.SpringError(w, r, http.StatusForbidden, "Admin access required")
		return nil
	}
	return p
}

// ---------------------------------------------------------------------------
// small helpers
// ---------------------------------------------------------------------------

// pageParams parses ?page=&size=. Invalid values answer 400 (the Java app
// answered 500 for negative pages and size=0). Size is capped at 100.
func pageParams(w http.ResponseWriter, r *http.Request, defSize int) (page, size int, ok bool) {
	page, size = 0, defSize
	q := r.URL.Query()
	if v := q.Get("page"); v != "" {
		n, err := strconv.Atoi(v)
		if err != nil || n < 0 {
			httpx.SpringError(w, r, http.StatusBadRequest, "Invalid page parameter")
			return 0, 0, false
		}
		page = n
	}
	if v := q.Get("size"); v != "" {
		n, err := strconv.Atoi(v)
		if err != nil || n < 1 {
			httpx.SpringError(w, r, http.StatusBadRequest, "Invalid size parameter")
			return 0, 0, false
		}
		size = n
	}
	if size > 100 {
		size = 100
	}
	return page, size, true
}

func strPtr(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}

func blank(s string) bool { return strings.TrimSpace(s) == "" }

func dbError(w http.ResponseWriter, r *http.Request, err error) {
	slog.Error("database error", "path", r.URL.Path, "error", err)
	httpx.SpringError(w, r, http.StatusInternalServerError, "")
}

// likePattern escapes LIKE wildcards in user input and wraps it in %...%.
func likePattern(s string) string {
	s = strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`).Replace(s)
	return "%" + s + "%"
}
