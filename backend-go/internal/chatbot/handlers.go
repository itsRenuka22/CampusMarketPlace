package chatbot

import (
	"crypto/rand"
	"errors"
	"net/http"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/itsrenuka22/campusmarketplace/backend-go/internal/auth"
	"github.com/itsrenuka22/campusmarketplace/backend-go/internal/httpx"
)

var sessionIDRe = regexp.MustCompile(`^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$`)

// verifiedUser is the signed-in caller's id, or "" for anonymous callers.
func verifiedUser(r *http.Request) string {
	if p := auth.From(r.Context()); p != nil && !p.Deleted {
		return p.ID
	}
	return ""
}

// authorized answers 403 and returns false when the conversation is someone else's.
func (h *Handler) authorized(w http.ResponseWriter, r *http.Request, sessionID string) bool {
	err := h.svc.Authorize(r.Context(), sessionID, verifiedUser(r))
	switch {
	case err == nil:
		return true
	case errors.Is(err, ErrNotYourConversation):
		errBody(w, http.StatusForbidden, "Forbidden", "This conversation belongs to another user.", nil)
	default:
		errBody(w, http.StatusInternalServerError, "Failed to check conversation", "I'm sorry, something went wrong.", nil)
	}
	return false
}

func randRead(b []byte) (int, error) { return rand.Read(b) }

// Handler exposes the chatbot over HTTP under /api/chatbot.
type Handler struct{ svc *Service }

func NewHandler(svc *Service) *Handler { return &Handler{svc: svc} }

func (h *Handler) Register(mux *http.ServeMux) {
	// Each query can trigger a paid model call, so it is rate limited per client.
	limiter := httpx.NewRateLimiter(60, time.Minute)
	mux.HandleFunc("POST /api/chatbot/query", limiter.Wrap(h.query))
	mux.HandleFunc("GET /api/chatbot/conversations/{sessionId}", h.history)
	mux.HandleFunc("POST /api/chatbot/conversations/new", h.newConversation)
	mux.HandleFunc("DELETE /api/chatbot/conversations/{sessionId}", h.deleteConversation)
	mux.HandleFunc("POST /api/chatbot/analytics/click", h.click)
	mux.HandleFunc("GET /api/chatbot/suggestions", h.suggestions)
	mux.HandleFunc("GET /api/chatbot/health", h.health)
	mux.HandleFunc("GET /api/chatbot/ai-status", h.aiStatus)
}

// errBody is the JSON error shape the chatbot endpoints always used.
func errBody(w http.ResponseWriter, status int, err, msg string, extra map[string]any) {
	body := map[string]any{"error": err, "message": msg, "timestamp": httpx.Time(time.Now().UTC())}
	for k, v := range extra {
		body[k] = v
	}
	httpx.JSON(w, status, body)
}

func (h *Handler) query(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Message   string `json:"message"`
		SessionID string `json:"sessionId"`
		UserID    string `json:"userId"`
	}
	if !httpx.DecodeJSON(w, r, &in) {
		return
	}
	// Used to be a 500 for any validation failure; it is a client error.
	if strings.TrimSpace(in.Message) == "" {
		errBody(w, http.StatusBadRequest, "Validation failed", "Message cannot be blank", nil)
		return
	}
	if utf8.RuneCountInString(in.Message) > 1000 {
		errBody(w, http.StatusBadRequest, "Validation failed", "Message cannot exceed 1000 characters", nil)
		return
	}
	if in.SessionID == "" {
		in.SessionID = newUUID()
	}
	// Session ids are issued by the server (random UUIDs), so one that is
	// merely guessable cannot be used to reach someone else's conversation.
	if !sessionIDRe.MatchString(in.SessionID) {
		errBody(w, http.StatusBadRequest, "Validation failed", "sessionId must be a UUID (start a conversation to get one)", nil)
		return
	}
	if !h.authorized(w, r, in.SessionID) {
		return
	}
	httpx.JSON(w, http.StatusOK, h.svc.ProcessQuery(r.Context(), in.Message, in.SessionID, verifiedUser(r), in.UserID))
}

func (h *Handler) history(w http.ResponseWriter, r *http.Request) {
	sid := r.PathValue("sessionId")
	if !h.authorized(w, r, sid) {
		return
	}
	msgs, err := h.svc.HistoryForSession(r.Context(), sid)
	if err != nil {
		errBody(w, http.StatusInternalServerError, "Failed to retrieve conversation history",
			"I'm sorry, I couldn't retrieve the conversation history.", nil)
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"sessionId": sid, "messages": msgs, "messageCount": len(msgs)})
}

func (h *Handler) newConversation(w http.ResponseWriter, r *http.Request) {
	verified := ""
	if p := auth.From(r.Context()); p != nil && !p.Deleted {
		verified = p.ID
	}
	sid, err := h.svc.CreateConversation(r.Context(), verified)
	if err != nil {
		errBody(w, http.StatusInternalServerError, "Failed to create new conversation",
			"I'm sorry, I couldn't create a new conversation.", nil)
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{
		"sessionId": sid, "message": "New conversation created", "timestamp": httpx.Time(time.Now().UTC()),
	})
}

func (h *Handler) deleteConversation(w http.ResponseWriter, r *http.Request) {
	if !h.authorized(w, r, r.PathValue("sessionId")) {
		return
	}
	if err := h.svc.DeleteConversation(r.Context(), r.PathValue("sessionId")); err != nil {
		errBody(w, http.StatusInternalServerError, "Failed to delete conversation",
			"I'm sorry, I couldn't delete the conversation.", nil)
		return
	}
	httpx.NoContent(w)
}

func (h *Handler) click(w http.ResponseWriter, r *http.Request) {
	var in struct {
		ListingID string `json:"listingId"`
		SessionID string `json:"sessionId"`
	}
	if !httpx.DecodeJSON(w, r, &in) {
		return
	}
	verified := ""
	if p := auth.From(r.Context()); p != nil && !p.Deleted {
		verified = p.ID
	}
	if err := h.svc.RecordClick(r.Context(), in.ListingID, in.SessionID, verified); err != nil {
		errBody(w, http.StatusInternalServerError, "Failed to track click", "Click tracking failed", nil)
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{
		"message": "Click tracked successfully", "listingId": nilIfEmpty(in.ListingID), "sessionId": nilIfEmpty(in.SessionID),
	})
}

func nilIfEmpty(s string) any {
	if s == "" {
		return nil
	}
	return s
}

func (h *Handler) suggestions(w http.ResponseWriter, r *http.Request) {
	httpx.JSON(w, http.StatusOK, map[string]any{
		"suggestions": []string{"Find textbooks for CMPE 202", "Laptops under $500", "Used furniture", "School supplies", "Electronics deals"},
		"categories": []map[string]string{
			{"id": "TEXTBOOKS", "name": "Textbooks", "icon": "book"},
			{"id": "GADGETS", "name": "Electronics", "icon": "laptop"},
			{"id": "ESSENTIALS", "name": "Essentials", "icon": "backpack"},
			{"id": "NON_ESSENTIALS", "name": "Furniture & More", "icon": "chair"},
		},
	})
}

// health is what the load balancer probes: it must answer 200 whenever the
// process is up.
func (h *Handler) health(w http.ResponseWriter, r *http.Request) {
	httpx.JSON(w, http.StatusOK, map[string]any{
		"status": "healthy", "service": "chatbot", "aiEnabled": h.svc.intent.Available(),
		"timestamp": httpx.Time(time.Now().UTC()),
	})
}

func (h *Handler) aiStatus(w http.ResponseWriter, r *http.Request) {
	httpx.JSON(w, http.StatusOK, map[string]any{
		"aiEnabled": h.svc.intent.Available(), "provider": "Google Gemini", "fallbackEnabled": true,
		"timestamp": httpx.Time(time.Now().UTC()),
	})
}
