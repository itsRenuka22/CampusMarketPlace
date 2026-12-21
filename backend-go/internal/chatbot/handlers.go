package chatbot

import (
	"crypto/rand"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/itsrenuka22/campusmarketplace/backend-go/internal/auth"
	"github.com/itsrenuka22/campusmarketplace/backend-go/internal/httpx"
)

func randRead(b []byte) (int, error) { return rand.Read(b) }

// Handler exposes the chatbot over HTTP under /api/chatbot.
type Handler struct{ svc *Service }

func NewHandler(svc *Service) *Handler { return &Handler{svc: svc} }

func (h *Handler) Register(mux *http.ServeMux) {
	mux.HandleFunc("POST /api/chatbot/query", h.query)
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
	if utf8.RuneCountInString(in.SessionID) > 255 {
		errBody(w, http.StatusBadRequest, "Validation failed", "sessionId is too long", nil)
		return
	}
	verified := ""
	if p := auth.From(r.Context()); p != nil && !p.Deleted {
		verified = p.ID
	}
	httpx.JSON(w, http.StatusOK, h.svc.ProcessQuery(r.Context(), in.Message, in.SessionID, verified, in.UserID))
}

func (h *Handler) history(w http.ResponseWriter, r *http.Request) {
	sid := r.PathValue("sessionId")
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
