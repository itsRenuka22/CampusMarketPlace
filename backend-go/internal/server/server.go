// Package server wires the HTTP handler chain together so main and the tests
// run exactly the same stack.
package server

import (
	"net/http"

	"github.com/itsrenuka22/campusmarketplace/backend-go/internal/api"
	"github.com/itsrenuka22/campusmarketplace/backend-go/internal/auth"
	"github.com/itsrenuka22/campusmarketplace/backend-go/internal/chatbot"
	"github.com/itsrenuka22/campusmarketplace/backend-go/internal/config"
	"github.com/itsrenuka22/campusmarketplace/backend-go/internal/httpx"
	"github.com/jackc/pgx/v5/pgxpool"
)

// New builds the full handler. Call the returned close func on shutdown.
func New(cfg *config.Config, pool *pgxpool.Pool, intent chatbot.Intent) (http.Handler, func()) {
	authSvc := auth.New(cfg.AuthSecret, cfg.TokenTTL, pool)
	app := api.New(cfg, pool, authSvc)
	bot := chatbot.NewHandler(chatbot.NewService(pool, intent, cfg.ChatbotMaxResults, cfg.ChatbotMaxHistory))

	mux := http.NewServeMux()
	app.Register(mux)
	bot.Register(mux)

	h := httpx.Chain(router{mux},
		httpx.Recover,
		httpx.AccessLog,
		httpx.SecurityHeaders,
		httpx.CORS(cfg.CORSAllowedOrigins),
		authSvc.Middleware,
	)
	return h, app.Close
}

// router sends unmatched requests to the same JSON error bodies Spring Boot
// produced for 404 and 405.
type router struct{ mux *http.ServeMux }

func (rt router) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	h, pattern := rt.mux.Handler(r)
	if pattern != "" {
		rt.mux.ServeHTTP(w, r) // ServeHTTP (not h) so path wildcards are populated
		return
	}
	cw := &captureWriter{header: http.Header{}, status: http.StatusOK}
	h.ServeHTTP(cw, r)
	switch {
	case cw.status >= 300 && cw.status < 400:
		if loc := cw.header.Get("Location"); loc != "" {
			w.Header().Set("Location", loc)
		}
		w.WriteHeader(cw.status)
	case cw.status == http.StatusMethodNotAllowed:
		if allow := cw.header.Get("Allow"); allow != "" {
			w.Header().Set("Allow", allow)
		}
		httpx.SpringError(w, r, http.StatusMethodNotAllowed, "")
	default:
		httpx.SpringError(w, r, http.StatusNotFound, "")
	}
}

type captureWriter struct {
	header http.Header
	status int
}

func (c *captureWriter) Header() http.Header         { return c.header }
func (c *captureWriter) Write(b []byte) (int, error) { return len(b), nil }
func (c *captureWriter) WriteHeader(s int)           { c.status = s }
