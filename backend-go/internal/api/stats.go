package api

import (
	"context"
	"encoding/json"
	"net/http"
	"sync"
	"time"

	"github.com/itsrenuka22/campusmarketplace/backend-go/internal/httpx"
	"github.com/jackc/pgx/v5/pgxpool"
)

// DashboardStats is the payload of the stats endpoint and the SSE stream.
type DashboardStats struct {
	TotalUsers     int64  `json:"totalUsers"`
	ActiveListings int64  `json:"activeListings"`
	MessagesToday  int64  `json:"messagesToday"`
	SystemStatus   string `json:"systemStatus"` // Healthy | Degraded | Offline
}

func computeStats(ctx context.Context, pool *pgxpool.Pool) DashboardStats {
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	s := DashboardStats{SystemStatus: "Healthy"}
	if err := pool.QueryRow(ctx, `SELECT count(*) FROM users`).Scan(&s.TotalUsers); err != nil {
		return DashboardStats{SystemStatus: "Offline"}
	}
	if err := pool.QueryRow(ctx, `SELECT count(*) FROM listings l JOIN users u ON u.id = l.seller_id
		WHERE l.status = 'ACTIVE' AND `+sellerVisible).Scan(&s.ActiveListings); err != nil {
		s.SystemStatus = "Degraded"
	}
	if err := pool.QueryRow(ctx, `SELECT count(*) FROM messages WHERE created_at >= date_trunc('day', now() at time zone 'utc')`).Scan(&s.MessagesToday); err != nil {
		s.SystemStatus = "Degraded"
	}
	return s
}

// StatsHub fans the current stats out to every connected SSE client, every
// 15 seconds and whenever something changes (Publish). Publishes are coalesced
// so a burst of writes costs one set of queries.
type StatsHub struct {
	pool    *pgxpool.Pool
	mu      sync.Mutex
	subs    map[chan []byte]struct{}
	trigger chan struct{}
	done    chan struct{}
}

func newStatsHub(pool *pgxpool.Pool) *StatsHub {
	h := &StatsHub{pool: pool, subs: map[chan []byte]struct{}{}, trigger: make(chan struct{}, 1), done: make(chan struct{})}
	go h.loop()
	return h
}

func (h *StatsHub) Close() { close(h.done) }

// Publish asks the hub to broadcast fresh stats soon. Never blocks.
func (h *StatsHub) Publish() {
	select {
	case h.trigger <- struct{}{}:
	default:
	}
}

func (h *StatsHub) loop() {
	tick := time.NewTicker(15 * time.Second)
	defer tick.Stop()
	for {
		select {
		case <-h.done:
			return
		case <-tick.C:
		case <-h.trigger:
			time.Sleep(250 * time.Millisecond) // let a burst of writes settle
			select {
			case <-h.trigger:
			default:
			}
		}
		h.mu.Lock()
		n := len(h.subs)
		h.mu.Unlock()
		if n == 0 {
			continue
		}
		frame := stateFrame(computeStats(context.Background(), h.pool))
		h.mu.Lock()
		for ch := range h.subs {
			select {
			case ch <- frame:
			default: // slow client: drop this update, it gets the next one
			}
		}
		h.mu.Unlock()
	}
}

func stateFrame(s DashboardStats) []byte {
	b, _ := json.Marshal(s)
	return append(append([]byte("event:stats\ndata:"), b...), '\n', '\n')
}

func (h *StatsHub) subscribe() (chan []byte, func()) {
	ch := make(chan []byte, 4)
	h.mu.Lock()
	h.subs[ch] = struct{}{}
	h.mu.Unlock()
	return ch, func() {
		h.mu.Lock()
		delete(h.subs, ch)
		h.mu.Unlock()
	}
}

// GET /api/admin/stats and /api/admin/stats/dashboard/stats
func (a *App) statsHandler(w http.ResponseWriter, r *http.Request) {
	if a.requireAdmin(w, r) == nil {
		return
	}
	httpx.JSON(w, http.StatusOK, computeStats(r.Context(), a.pool))
}

// GET /api/admin/stats/users/count
func (a *App) userCount(w http.ResponseWriter, r *http.Request) {
	if a.requireAdmin(w, r) == nil {
		return
	}
	var n int64
	if err := a.pool.QueryRow(r.Context(), `SELECT count(*) FROM users`).Scan(&n); err != nil {
		dbError(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]int64{"totalUsers": n})
}

// GET .../stats/stream - Server-Sent Events: a snapshot immediately, then an
// update every 15 s and after changes.
func (a *App) statsStream(w http.ResponseWriter, r *http.Request) {
	if a.requireAdmin(w, r) == nil {
		return
	}
	fl, ok := w.(http.Flusher)
	if !ok {
		httpx.SpringError(w, r, http.StatusInternalServerError, "streaming unsupported")
		return
	}
	h := w.Header()
	h.Set("Content-Type", "text/event-stream")
	h.Set("Cache-Control", "no-cache")
	h.Set("X-Accel-Buffering", "no") // keep nginx from buffering the stream
	w.WriteHeader(http.StatusOK)

	ch, cancel := a.stats.subscribe()
	defer cancel()
	_, _ = w.Write(stateFrame(computeStats(r.Context(), a.pool)))
	fl.Flush()

	keepalive := time.NewTicker(25 * time.Second) // below the load balancer's idle timeout
	defer keepalive.Stop()
	for {
		select {
		case <-r.Context().Done():
			return
		case frame := <-ch:
			if _, err := w.Write(frame); err != nil {
				return
			}
			fl.Flush()
		case <-keepalive.C:
			if _, err := w.Write([]byte(": keepalive\n\n")); err != nil {
				return
			}
			fl.Flush()
		}
	}
}
