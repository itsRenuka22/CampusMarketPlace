package api

import (
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/itsrenuka22/campusmarketplace/backend-go/internal/auth"
	"github.com/itsrenuka22/campusmarketplace/backend-go/internal/httpx"
	"github.com/jackc/pgx/v5"
)

// msgUser is the trimmed user object embedded in message payloads.
type msgUser struct {
	ID              string  `json:"id"`
	Username        *string `json:"username"`
	Email           *string `json:"email"` // only the user themself (and admins) see an email address
	FullName        string  `json:"fullName"`
	ProfileImageURL *string `json:"profileImageUrl"`
}

type MessageDTO struct {
	ID        string      `json:"id"`
	Content   string      `json:"content"`
	IsRead    bool        `json:"isRead"`
	CreatedAt *httpx.Time `json:"createdAt"`
	Sender    msgUser     `json:"sender"`
	Receiver  msgUser     `json:"receiver"`
	ListingID *string     `json:"listingId"`
}

const messageSelect = `
SELECT m.id, m.content, COALESCE(m.is_read,false), m.created_at, m.listing_id,
       s.id, s.email, s.full_name, s.profile_image_url,
       r.id, r.email, r.full_name, r.profile_image_url
FROM messages m JOIN users s ON s.id = m.sender_id JOIN users r ON r.id = m.receiver_id`

// scanMessages reads message rows. Email addresses are only filled in for the
// viewer's own account (and for every account when the viewer is an admin), so
// messaging someone cannot be used to harvest their address.
func scanMessages(rows pgx.Rows, viewer *auth.Principal) ([]MessageDTO, error) {
	defer rows.Close()
	out := []MessageDTO{}
	for rows.Next() {
		var m MessageDTO
		var created *time.Time
		var sEmail, rEmail string
		if err := rows.Scan(&m.ID, &m.Content, &m.IsRead, &created, &m.ListingID,
			&m.Sender.ID, &sEmail, &m.Sender.FullName, &m.Sender.ProfileImageURL,
			&m.Receiver.ID, &rEmail, &m.Receiver.FullName, &m.Receiver.ProfileImageURL); err != nil {
			return nil, err
		}
		if viewer != nil && (viewer.IsAdmin() || viewer.ID == m.Sender.ID) {
			m.Sender.Email = &sEmail
		}
		if viewer != nil && (viewer.IsAdmin() || viewer.ID == m.Receiver.ID) {
			m.Receiver.Email = &rEmail
		}
		m.CreatedAt = httpx.TimePtr(created)
		out = append(out, m)
	}
	return out, rows.Err()
}

// POST /api/messages - the sender is always the signed-in user.
func (a *App) sendMessage(w http.ResponseWriter, r *http.Request) {
	p := a.requireUser(w, r)
	if p == nil {
		return
	}
	var in struct {
		ReceiverID string  `json:"receiverId"`
		Content    string  `json:"content"`
		ListingID  *string `json:"listingId"`
		SenderID   string  `json:"senderId"`
	}
	if !httpx.DecodeJSON(w, r, &in) {
		return
	}
	if in.SenderID != "" && in.SenderID != p.ID {
		httpx.Text(w, http.StatusForbidden, "Not authorized to send messages as another user")
		return
	}
	if in.ReceiverID == "" || blank(in.Content) {
		httpx.Text(w, http.StatusBadRequest, "receiverId and content are required")
		return
	}
	if utf8.RuneCountInString(in.Content) > 5000 {
		httpx.Text(w, http.StatusBadRequest, "Message is too long (max 5000 characters)")
		return
	}
	ctx := r.Context()
	var ok bool
	if err := a.pool.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM users WHERE id=$1 AND COALESCE(deleted,false)=false)`, in.ReceiverID).Scan(&ok); err != nil {
		dbError(w, r, err)
		return
	}
	if !ok {
		httpx.Text(w, http.StatusBadRequest, "Receiver not found")
		return
	}
	var listingID *string
	if in.ListingID != nil && *in.ListingID != "" {
		var lok bool
		if err := a.pool.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM listings WHERE id=$1)`, *in.ListingID).Scan(&lok); err != nil {
			dbError(w, r, err)
			return
		}
		if lok {
			listingID = in.ListingID
		}
	}
	id := newID()
	if _, err := a.pool.Exec(ctx, `INSERT INTO messages (id, content, is_read, sender_id, receiver_id, listing_id, created_at)
		VALUES ($1,$2,false,$3,$4,$5,(now() at time zone 'utc'))`, id, in.Content, p.ID, in.ReceiverID, listingID); err != nil {
		dbError(w, r, err)
		return
	}
	rows, err := a.pool.Query(ctx, messageSelect+` WHERE m.id=$1`, id)
	if err != nil {
		dbError(w, r, err)
		return
	}
	ms, err := scanMessages(rows, p)
	if err != nil || len(ms) == 0 {
		dbError(w, r, err)
		return
	}
	a.stats.Publish()
	httpx.JSON(w, http.StatusOK, ms[0])
}

// userParam returns the caller. If the request also names a user id (the old
// API required it as a query parameter) it must be the caller's own.
func (a *App) messageUser(w http.ResponseWriter, r *http.Request, claimed string) *auth.Principal {
	p := a.requireUser(w, r)
	if p == nil {
		return nil
	}
	if claimed != "" && claimed != p.ID {
		httpx.Text(w, http.StatusForbidden, "Not authorized to read another user's messages")
		return nil
	}
	return p
}

// GET /api/messages/conversations
func (a *App) conversations(w http.ResponseWriter, r *http.Request) {
	p := a.messageUser(w, r, r.URL.Query().Get("userId"))
	if p == nil {
		return
	}
	// One row per conversation partner: latest message + unread count.
	rows, err := a.pool.Query(r.Context(), `
WITH mine AS (
  SELECT m.*, CASE WHEN m.sender_id = $1 THEN m.receiver_id ELSE m.sender_id END AS other_id
  FROM messages m WHERE m.sender_id = $1 OR m.receiver_id = $1
), last AS (
  SELECT DISTINCT ON (other_id) other_id, content, created_at, listing_id
  FROM mine ORDER BY other_id, created_at DESC, id
), unread AS (
  SELECT other_id, count(*) AS n FROM mine WHERE receiver_id = $1 AND COALESCE(is_read,false) = false GROUP BY other_id
)
SELECT l.other_id, u.full_name, l.content, l.created_at, COALESCE(un.n,0), l.listing_id, li.title
FROM last l
JOIN users u ON u.id = l.other_id
LEFT JOIN unread un ON un.other_id = l.other_id
LEFT JOIN listings li ON li.id = l.listing_id
ORDER BY l.created_at DESC`, p.ID)
	if err != nil {
		dbError(w, r, err)
		return
	}
	defer rows.Close()
	out := []map[string]any{}
	for rows.Next() {
		var other, name, content string
		var at *time.Time
		var unread int64
		var listingID, title *string
		if err := rows.Scan(&other, &name, &content, &at, &unread, &listingID, &title); err != nil {
			dbError(w, r, err)
			return
		}
		lt := "General Chat"
		if title != nil {
			lt = *title
		}
		avatar := ""
		if rs := []rune(strings.TrimSpace(name)); len(rs) > 0 {
			avatar = strings.ToUpper(string(rs[0]))
		}
		var tm any
		if t := httpx.TimePtr(at); t != nil {
			tm = t
		}
		out = append(out, map[string]any{
			"id": "conv-" + other + "-" + p.ID, "name": name, "lastMessage": content, "time": tm,
			"unread": unread, "listingTitle": lt, "avatar": avatar, "otherUserId": other, "listingId": listingID,
		})
	}
	if rows.Err() != nil {
		dbError(w, r, rows.Err())
		return
	}
	httpx.JSON(w, http.StatusOK, out)
}

// otherFromConversationID extracts the other participant from "conv-<a>-<b>",
// where one of a/b is the caller. User ids may themselves contain dashes
// (UUIDs do), so the caller's id is matched at either end instead of guessing
// where to split.
func otherFromConversationID(conv, me string) (string, bool) {
	rest := strings.TrimPrefix(conv, "conv-")
	switch {
	case strings.HasPrefix(rest, me+"-") && len(rest) > len(me)+1:
		return rest[len(me)+1:], true
	case strings.HasSuffix(rest, "-"+me) && len(rest) > len(me)+1:
		return rest[:len(rest)-len(me)-1], true
	}
	return "", false
}

func (a *App) between(w http.ResponseWriter, r *http.Request, viewer *auth.Principal, me, other string) {
	rows, err := a.pool.Query(r.Context(), messageSelect+`
 WHERE (m.sender_id=$1 AND m.receiver_id=$2) OR (m.sender_id=$2 AND m.receiver_id=$1)
 ORDER BY m.created_at ASC, m.id`, me, other)
	if err != nil {
		dbError(w, r, err)
		return
	}
	ms, err := scanMessages(rows, viewer)
	if err != nil {
		dbError(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusOK, ms)
}

// GET /api/messages/conversation/{conversationId}
func (a *App) conversationMessages(w http.ResponseWriter, r *http.Request) {
	p := a.requireUser(w, r)
	if p == nil {
		return
	}
	other, ok := otherFromConversationID(r.PathValue("conversationId"), p.ID)
	if !ok {
		httpx.Text(w, http.StatusBadRequest, "Invalid conversation id")
		return
	}
	a.between(w, r, p, p.ID, other)
}

// GET /api/messages/user/{userId}?currentUserId=
func (a *App) messagesWithUser(w http.ResponseWriter, r *http.Request) {
	p := a.messageUser(w, r, r.URL.Query().Get("currentUserId"))
	if p == nil {
		return
	}
	a.between(w, r, p, p.ID, r.PathValue("userId"))
}

// PUT /api/messages/{messageId}/read - only the receiver can mark a message read.
func (a *App) markMessageRead(w http.ResponseWriter, r *http.Request) {
	p := a.requireUser(w, r)
	if p == nil {
		return
	}
	if _, err := a.pool.Exec(r.Context(), `UPDATE messages SET is_read=true WHERE id=$1 AND receiver_id=$2`,
		r.PathValue("messageId"), p.ID); err != nil {
		dbError(w, r, err)
		return
	}
	httpx.OK(w)
}

// PUT /api/messages/conversation/{conversationId}/read - marks what the other
// person sent to the caller. (The Java version also flipped the caller's own
// outgoing messages.)
func (a *App) markConversationRead(w http.ResponseWriter, r *http.Request) {
	p := a.requireUser(w, r)
	if p == nil {
		return
	}
	other, ok := otherFromConversationID(r.PathValue("conversationId"), p.ID)
	if !ok {
		httpx.Text(w, http.StatusBadRequest, "Invalid conversation id")
		return
	}
	if _, err := a.pool.Exec(r.Context(), `UPDATE messages SET is_read=true
		WHERE receiver_id=$1 AND sender_id=$2 AND COALESCE(is_read,false)=false`, p.ID, other); err != nil {
		dbError(w, r, err)
		return
	}
	httpx.OK(w)
}
