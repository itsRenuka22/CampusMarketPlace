package chatbot

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"math"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/itsrenuka22/campusmarketplace/backend-go/internal/httpx"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Response types ------------------------------------------------------------

type Response struct {
	Message           string          `json:"message"`
	SessionID         string          `json:"sessionId"`
	Results           []Result        `json:"results"`
	Suggestions       []string        `json:"suggestions"`
	Timestamp         httpx.Time      `json:"timestamp"`
	SearchMetadata    *SearchMetadata `json:"searchMetadata"`
	ConversationState *string         `json:"conversationState"`
}

type Result struct {
	ID             string        `json:"id"`
	Title          string        `json:"title"`
	Description    *string       `json:"description"`
	Price          httpx.Decimal `json:"price"`
	Category       string        `json:"category"`
	Condition      string        `json:"condition"`
	ImageURL       *string       `json:"imageUrl"`
	Seller         Seller        `json:"seller"`
	RelevanceScore float64       `json:"relevanceScore"`
}

type Seller struct {
	ID         string `json:"id"`
	Username   string `json:"username"`
	FullName   string `json:"fullName"`
	IsVerified bool   `json:"isVerified"`
}

type SearchMetadata struct {
	Category     *string  `json:"category"`
	MinPrice     *float64 `json:"minPrice"`
	MaxPrice     *float64 `json:"maxPrice"`
	Keywords     []string `json:"keywords"`
	TotalResults int      `json:"totalResults"`
	SearchTime   int64    `json:"searchTime"`
	Query        string   `json:"query"`
}

// Conversation states (match the CHECK constraint on the table).
const (
	stateGreeting      = "GREETING"
	stateSearching     = "SEARCHING"
	stateGathering     = "GATHERING_DETAILS"
	stateRefining      = "REFINING"
	stateAssisting     = "ASSISTING_ACTION"
	stateClosing       = "CLOSING"
	statePresentingRes = "PRESENTING_RESULTS"
)

type Service struct {
	pool       *pgxpool.Pool
	intent     Intent
	maxResults int
	maxHistory int
	now        func() time.Time
}

func NewService(pool *pgxpool.Pool, intent Intent, maxResults, maxHistory int) *Service {
	if maxResults < 1 {
		maxResults = 5
	}
	if maxHistory < 1 {
		maxHistory = 10
	}
	return &Service{pool: pool, intent: intent, maxResults: maxResults, maxHistory: maxHistory, now: func() time.Time { return time.Now().UTC() }}
}

func newUUID() string {
	var b [16]byte
	_, _ = randRead(b[:])
	b[6] = (b[6] & 0x0f) | 0x40
	b[8] = (b[8] & 0x3f) | 0x80
	return fmt.Sprintf("%x-%x-%x-%x-%x", b[0:4], b[4:6], b[6:8], b[8:10], b[10:16])
}

// ProcessQuery handles one chat turn. userID is the verified signed-in user
// (may be empty); claimedUser is the userId the client put in the body, which
// is only used for the "please log in" gate.
func (s *Service) ProcessQuery(ctx context.Context, message, sessionID, verifiedUser, claimedUser string) Response {
	resp, err := s.processQuery(ctx, message, sessionID, verifiedUser, claimedUser)
	if err != nil {
		slog.Error("chatbot query failed", "error", err)
		return Response{
			SessionID: sessionID, Timestamp: httpx.Time(s.now()),
			Message:     "I'm sorry, I encountered an error processing your request. Please try again.",
			Suggestions: []string{"Try a simpler search", "Browse all listings", "Start over"},
		}
	}
	return resp
}

func (s *Service) processQuery(ctx context.Context, message, sessionID, verifiedUser, claimedUser string) (Response, error) {
	convID, state, err := s.getOrCreateConversation(ctx, sessionID, verifiedUser)
	if err != nil {
		return Response{}, err
	}
	// History is read BEFORE the new message is stored, so the model does not
	// see the current message twice (the Java version did).
	history, err := s.history(ctx, convID)
	if err != nil {
		return Response{}, err
	}
	if err := s.saveMessage(ctx, convID, "USER", message, nil); err != nil {
		return Response{}, err
	}

	// No database transaction or connection is held while the model is called.
	ir := s.intent.Detect(ctx, message, history)

	userID := verifiedUser
	if userID == "" {
		userID = strings.TrimSpace(claimedUser)
	}
	resp := Response{SessionID: sessionID, Timestamp: httpx.Time(s.now())}
	if ir.Call == nil {
		resp.Message = ir.Text
		resp.Suggestions = defaultSuggestions()
	} else {
		state, err = s.handleCall(ctx, &resp, ir.Call, message, userID, convID, state)
		if err != nil {
			return Response{}, err
		}
	}
	if len(resp.Results) > 0 {
		state = statePresentingRes
	}
	resp.ConversationState = &state

	meta := map[string]any{}
	if resp.Results != nil {
		meta["resultsCount"] = len(resp.Results)
	}
	if sm := resp.SearchMetadata; sm != nil {
		m := map[string]any{"totalResults": sm.TotalResults, "searchTime": sm.SearchTime, "query": sm.Query}
		if sm.Category != nil {
			m["category"] = *sm.Category
		}
		if sm.MinPrice != nil {
			m["minPrice"] = *sm.MinPrice
		}
		if sm.MaxPrice != nil {
			m["maxPrice"] = *sm.MaxPrice
		}
		if sm.Keywords != nil {
			m["keywords"] = sm.Keywords
		}
		meta["searchMetadata"] = m
	}
	if err := s.saveMessage(ctx, convID, "ASSISTANT", resp.Message, meta); err != nil {
		return Response{}, err
	}
	if _, err := s.pool.Exec(ctx, `UPDATE chatbot_conversations SET current_state=$2, updated_at=$3 WHERE id=$1`, convID, state, s.now()); err != nil {
		return Response{}, err
	}
	return resp, nil
}

// Conversations & messages --------------------------------------------------

func (s *Service) getOrCreateConversation(ctx context.Context, sessionID, userID string) (string, string, error) {
	var id, state string
	err := s.pool.QueryRow(ctx, `SELECT id::text, COALESCE(current_state,'GREETING') FROM chatbot_conversations WHERE session_id=$1`, sessionID).Scan(&id, &state)
	if err == nil {
		return id, state, nil
	}
	if !errors.Is(err, pgx.ErrNoRows) {
		return "", "", err
	}
	id = newUUID()
	var uid *string
	if userID != "" {
		uid = &userID
	}
	now := s.now()
	err = s.pool.QueryRow(ctx, `INSERT INTO chatbot_conversations (id, session_id, user_id, current_state, created_at, updated_at)
		VALUES ($1,$2,$3,'GREETING',$4,$4)
		ON CONFLICT (session_id) DO UPDATE SET updated_at = EXCLUDED.updated_at
		RETURNING id::text, COALESCE(current_state,'GREETING')`, id, sessionID, uid, now).Scan(&id, &state)
	return id, state, err
}

// CreateConversation makes an empty conversation and returns its session id.
func (s *Service) CreateConversation(ctx context.Context, userID string) (string, error) {
	sid := newUUID()
	var uid *string
	if userID != "" {
		uid = &userID
	}
	now := s.now()
	_, err := s.pool.Exec(ctx, `INSERT INTO chatbot_conversations (id, session_id, user_id, current_state, created_at, updated_at)
		VALUES ($1,$2,$3,'GREETING',$4,$4)`, newUUID(), sid, uid, now)
	return sid, err
}

func (s *Service) DeleteConversation(ctx context.Context, sessionID string) error {
	_, err := s.pool.Exec(ctx, `DELETE FROM chatbot_conversations WHERE session_id=$1`, sessionID)
	return err
}

func (s *Service) saveMessage(ctx context.Context, convID, role, content string, meta map[string]any) error {
	var metaArg any
	if meta != nil {
		b, err := json.Marshal(meta)
		if err != nil {
			return err
		}
		metaArg = string(b)
	}
	_, err := s.pool.Exec(ctx, `INSERT INTO chatbot_messages (id, conversation_id, role, content, metadata, created_at)
		VALUES ($1,$2,$3,$4,$5::jsonb,$6)`, newUUID(), convID, role, content, metaArg, s.now())
	return err
}

func (s *Service) history(ctx context.Context, convID string) ([]HistoryMsg, error) {
	rows, err := s.pool.Query(ctx, `SELECT role, content FROM chatbot_messages WHERE conversation_id=$1
		ORDER BY created_at DESC, id LIMIT $2`, convID, s.maxHistory)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []HistoryMsg
	for rows.Next() {
		var role, content string
		if err := rows.Scan(&role, &content); err != nil {
			return nil, err
		}
		r := "assistant"
		if role == "USER" {
			r = "user"
		}
		out = append(out, HistoryMsg{Role: r, Content: content})
	}
	// oldest first
	for i, j := 0, len(out)-1; i < j; i, j = i+1, j-1 {
		out[i], out[j] = out[j], out[i]
	}
	return out, rows.Err()
}

// ErrNotYourConversation is returned when a conversation belongs to another account.
var ErrNotYourConversation = errors.New("conversation belongs to another user")

// Authorize checks that the caller may use the conversation with this session
// id. A conversation started by a signed-in user belongs to that user; one
// started anonymously is reachable by whoever holds its (random) session id.
func (s *Service) Authorize(ctx context.Context, sessionID, verifiedUser string) error {
	var owner *string
	err := s.pool.QueryRow(ctx, `SELECT user_id FROM chatbot_conversations WHERE session_id=$1`, sessionID).Scan(&owner)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil
	}
	if err != nil {
		return err
	}
	if owner != nil && *owner != verifiedUser {
		return ErrNotYourConversation
	}
	return nil
}

// History returns a stored conversation for the API.
func (s *Service) HistoryForSession(ctx context.Context, sessionID string) ([]map[string]any, error) {
	rows, err := s.pool.Query(ctx, `SELECT m.id::text, m.role, m.content, m.created_at, m.metadata
		FROM chatbot_messages m JOIN chatbot_conversations c ON c.id = m.conversation_id
		WHERE c.session_id=$1 ORDER BY m.created_at ASC, m.id`, sessionID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []map[string]any{}
	for rows.Next() {
		var id, role, content string
		var at *time.Time
		var meta []byte
		if err := rows.Scan(&id, &role, &content, &at, &meta); err != nil {
			return nil, err
		}
		e := map[string]any{"id": id, "role": strings.ToLower(role), "content": content, "timestamp": httpx.TimePtr(at)}
		if len(meta) > 0 {
			e["metadata"] = json.RawMessage(meta)
		}
		out = append(out, e)
	}
	return out, rows.Err()
}

// RecordClick stores a "user clicked a result" analytics row.
func (s *Service) RecordClick(ctx context.Context, listingID, sessionID, userID string) error {
	var lid, sid, uid *string
	if listingID != "" {
		var ok bool
		if err := s.pool.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM listings WHERE id=$1)`, listingID).Scan(&ok); err != nil {
			return err
		}
		if ok {
			lid = &listingID
		}
	}
	if sessionID != "" {
		sid = &sessionID
	}
	if userID != "" {
		uid = &userID
	}
	_, err := s.pool.Exec(ctx, `INSERT INTO chatbot_query_analytics (id, user_id, session_id, query, clicked_listing_id, created_at)
		VALUES ($1,$2,$3,'click_tracking',$4,$5)`, newUUID(), uid, sid, lid, s.now())
	return err
}

// Function-call handling ----------------------------------------------------

func argStr(a map[string]any, k string) (string, bool) {
	v, ok := a[k]
	if !ok || v == nil {
		return "", false
	}
	switch t := v.(type) {
	case string:
		return t, true
	case float64:
		return strconv.FormatFloat(t, 'f', -1, 64), true
	case bool:
		return strconv.FormatBool(t), true
	}
	return "", false
}

func argNum(a map[string]any, k string) (*float64, bool) {
	v, ok := a[k]
	if !ok || v == nil {
		return nil, false
	}
	switch t := v.(type) {
	case float64:
		return &t, true
	case string:
		if f, err := strconv.ParseFloat(strings.TrimSpace(t), 64); err == nil {
			return &f, true
		}
	}
	return nil, false
}

func argList(a map[string]any, k string) ([]string, bool) {
	arr, ok := a[k].([]any)
	if !ok {
		return nil, false
	}
	out := make([]string, 0, len(arr))
	for _, x := range arr {
		if s, ok := x.(string); ok {
			out = append(out, s)
		}
	}
	return out, true
}

func (s *Service) handleCall(ctx context.Context, resp *Response, fc *FunctionCall, message, userID, convID, state string) (string, error) {
	switch fc.Name {
	case "greeting_response":
		s.greeting(resp, fc.Args)
		return stateGreeting, nil
	case "search_listings":
		return stateSearching, s.search(ctx, resp, fc.Args, message, userID)
	case "clarification_needed":
		s.clarify(resp, fc.Args)
		return stateGathering, nil
	case "refine_search":
		return stateRefining, s.refine(ctx, resp, fc.Args, message, convID)
	case "assist_action":
		s.assist(resp, fc.Args)
		return stateAssisting, nil
	case "end_conversation":
		s.end(resp, fc.Args)
		return stateClosing, nil
	}
	slog.Warn("unknown chatbot function", "name", fc.Name)
	resp.Message = "I'm not sure how to help with that. Could you try rephrasing your question?"
	resp.Suggestions = defaultSuggestions()
	return state, nil
}

func defaultSuggestions() []string {
	return []string{"Textbooks for CMPE courses", "Laptops under $500", "Furniture deals", "Show all listings"}
}

func (s *Service) greeting(resp *Response, a map[string]any) {
	t, _ := argStr(a, "greeting_type")
	switch t {
	case "morning":
		resp.Message = "Good morning! Welcome to Campus Marketplace. I'm here to help you find textbooks, electronics, furniture, and more. What are you looking for today?"
	case "afternoon":
		resp.Message = "Good afternoon! Welcome to Campus Marketplace. I can help you search for items or answer questions about listings. What would you like to find?"
	case "evening":
		resp.Message = "Good evening! Welcome to Campus Marketplace. I'm ready to help you find great deals on campus items. What are you searching for?"
	default:
		resp.Message = "Hello! Welcome to Campus Marketplace. I'm your AI assistant and I can help you find textbooks, gadgets, furniture, and other items. What are you looking for today?"
	}
	resp.Suggestions = []string{"Find textbooks for my classes", "Show me laptops under $500", "Browse furniture deals", "Search by course code"}
}

func (s *Service) clarify(resp *Response, a map[string]any) {
	q, ok := argStr(a, "question")
	if !ok {
		q = "Could you tell me more about what you're looking for?"
	}
	resp.Message = q
	if sg, ok := argList(a, "suggestions"); ok {
		resp.Suggestions = sg
	} else {
		resp.Suggestions = defaultSuggestions()
	}
}

func (s *Service) assist(resp *Response, a map[string]any) {
	t, ok := argStr(a, "action_type")
	if !ok {
		t = "view_details"
	}
	switch t {
	case "contact_seller":
		resp.Message = "To contact a seller:\n1. Click on the item you're interested in\n2. You'll see the seller's profile and contact options\n3. Use the message button to start a conversation\n\nWould you like me to help you find something else?"
		resp.Suggestions = []string{"Show me more items", "Start a new search", "That's all, thanks"}
	case "view_details":
		resp.Message = "Click on any item card to see full details including:\n- Complete description\n- All photos\n- Seller information\n- Condition details\n\nIs there a specific item you'd like to know more about?"
		resp.Suggestions = []string{"Show similar items", "Filter by condition", "Contact seller"}
	case "compare_items":
		resp.Message = "To compare items, I'd recommend:\n1. Open multiple items in separate tabs\n2. Compare prices, conditions, and seller ratings\n3. Check the listing dates for freshness\n\nWould you like me to search for more options to compare?"
		resp.Suggestions = []string{"Find more options", "Show cheaper alternatives", "Show newer listings"}
	case "save_item":
		resp.Message = "To save an item for later:\n1. Click on the item\n2. Use the save/bookmark button\n3. Access your saved items from your profile\n\nNote: You'll need to be logged in to save items."
		resp.Suggestions = []string{"Show me more items", "Start new search", "That's all for now"}
	case "ask_question":
		q, _ := argStr(a, "question")
		if q == "" {
			resp.Message = "I'd be happy to help! What would you like to know?"
		} else {
			resp.Message = "I'd be happy to help! Regarding your question: " + q + "\n\nFor specific item questions, it's best to message the seller directly."
		}
		resp.Suggestions = []string{"How do I pay?", "How does pickup work?", "Is this item still available?"}
	default:
		resp.Message = "I can help you with:\n- Viewing item details\n- Contacting sellers\n- Comparing items\n- Saving favorites\n\nWhat would you like to do?"
		resp.Suggestions = []string{"Contact seller", "Compare items", "Save for later"}
	}
}

func (s *Service) end(resp *Response, a map[string]any) {
	t, _ := argStr(a, "closing_type")
	switch t {
	case "found_item":
		resp.Message = "Great! I'm glad I could help you find what you were looking for. Good luck with your purchase! Feel free to come back anytime you need to find more items."
	case "will_return":
		resp.Message = "No problem! I'll be here whenever you're ready to search. Your conversation history will be saved so you can pick up where you left off."
	case "just_browsing":
		resp.Message = "Thanks for browsing! Remember, you can always come back to search for specific items or explore new listings. Have a great day!"
	case "need_help_later":
		resp.Message = "Sure thing! Take your time. I'm available 24/7 to help you find textbooks, electronics, furniture, and more. See you later!"
	default:
		resp.Message = "Thanks for using Campus Marketplace! Feel free to start a new conversation anytime you need help finding items. Take care!"
	}
	resp.Suggestions = []string{"Start new search", "Browse categories", "View trending items"}
}

func paramsFromArgs(a map[string]any) Params {
	var p Params
	p.Keywords, _ = argList(a, "keywords")
	p.Category, _ = argStr(a, "category")
	p.MinPrice, _ = argNum(a, "minPrice")
	p.MaxPrice, _ = argNum(a, "maxPrice")
	p.CourseCode, _ = argStr(a, "courseCode")
	p.Condition, _ = argStr(a, "condition")
	return p
}

func (s *Service) search(ctx context.Context, resp *Response, a map[string]any, message, userID string) error {
	if strings.TrimSpace(userID) == "" {
		resp.Message = "To view product listings and search items, please log in to your account. Once logged in, I can help you find textbooks, electronics, furniture, and more!"
		resp.Suggestions = []string{"Go to login page", "Create an account", "Tell me more about Campus Marketplace"}
		return nil
	}
	p := paramsFromArgs(a)
	all, err := s.activeListings(ctx)
	if err != nil {
		return err
	}
	now := s.now()
	found := Search(all, p, now)
	kws := cleanKeywords(p.Keywords)
	if len(found) == 0 && len(kws) > 0 {
		// retry without category/course code, then also without price
		found = Search(all, Params{Keywords: p.Keywords, MinPrice: p.MinPrice, MaxPrice: p.MaxPrice, Condition: p.Condition}, now)
		if len(found) == 0 && p.hasPriceRange() {
			found = Search(all, Params{Keywords: p.Keywords, Condition: p.Condition}, now)
		}
	}
	if len(found) == 0 {
		resp.Message = "I couldn't find any items matching your search. Let me suggest some alternatives:"
		resp.Suggestions = []string{"Try broader terms like 'textbook' or 'laptop'", "Remove price filters", "Browse all categories", "Show me all available items"}
		return nil
	}
	s.fillResults(resp, found, p, message)
	resp.Suggestions = s.searchSuggestions(p, len(found))
	return nil
}

func (s *Service) fillResults(resp *Response, found []Listing, p Params, message string) {
	n := len(found)
	top := found
	if len(top) > s.maxResults {
		top = top[:s.maxResults]
	}
	resp.Results = make([]Result, 0, len(top))
	for _, l := range top {
		resp.Results = append(resp.Results, toResult(l))
	}
	switch {
	case n == 1:
		resp.Message = "I found 1 item that matches your search:"
	case n <= s.maxResults:
		resp.Message = fmt.Sprintf("I found %d items that match your search:", n)
	default:
		resp.Message = fmt.Sprintf("I found %d items! Here are the top %d results:", n, s.maxResults)
	}
	md := &SearchMetadata{TotalResults: n, SearchTime: s.now().UnixMilli(), Query: message, MinPrice: p.MinPrice, MaxPrice: p.MaxPrice}
	if strings.TrimSpace(p.Category) != "" {
		c := p.Category
		md.Category = &c
	}
	if p.Keywords != nil {
		md.Keywords = p.Keywords
	}
	resp.SearchMetadata = md
}

func toResult(l Listing) Result {
	var desc *string
	if l.Description != "" {
		d := l.Description
		if r := []rune(d); len(r) > 150 {
			d = string(r[:147]) + "..."
		}
		desc = &d
	}
	var img *string
	if l.ImageURL != "" {
		img = &l.ImageURL
	}
	return Result{ID: l.ID, Title: l.Title, Description: desc, Price: httpx.Decimal(l.PriceText), Category: l.Category,
		Condition: l.Condition, ImageURL: img, RelevanceScore: 0,
		Seller: Seller{ID: l.SellerID, Username: l.SellerName, FullName: l.SellerFull, IsVerified: l.Verified}}
}

func (s *Service) searchSuggestions(p Params, count int) []string {
	var sg []string
	if count > s.maxResults {
		sg = append(sg, "Show me more results")
	}
	if p.MaxPrice != nil {
		sg = append(sg, fmt.Sprintf("Show items up to $%.0f", *p.MaxPrice*1.5))
	} else if count == 0 {
		sg = append(sg, "Remove price filters")
	}
	if p.MinPrice != nil && count == 0 {
		sg = append(sg, "Lower the minimum price")
	}
	if strings.TrimSpace(p.Category) != "" {
		sg = append(sg, "Search in other categories")
		switch strings.ToLower(p.Category) {
		case "textbooks":
			sg = append(sg, "Show me newer editions", "Browse electronics")
		case "electronics":
			sg = append(sg, "Show accessories", "Browse textbooks")
		case "furniture":
			sg = append(sg, "Show cheaper options", "Browse clothing")
		case "clothing":
			sg = append(sg, "Show different sizes", "Browse entertainment")
		case "entertainment":
			sg = append(sg, "Show games", "Browse sports")
		case "sports":
			sg = append(sg, "Show outdoor gear", "Browse furniture")
		}
	} else if count == 0 {
		sg = append(sg, "Try a specific category")
	}
	if p.Condition != "" && count == 0 {
		sg = append(sg, "Try different conditions")
	}
	if count == 0 {
		sg = append(sg, "Show all available items")
	}
	sg = append(sg, "Start a new search")
	if len(sg) > 4 {
		sg = sg[:4]
	}
	return sg
}

func (s *Service) refine(ctx context.Context, resp *Response, a map[string]any, message, convID string) error {
	typ, ok := argStr(a, "refinement_type")
	if !ok {
		typ = "filter_price"
	}
	var p Params
	// Start from the most recent search this conversation ran.
	rows, err := s.pool.Query(ctx, `SELECT metadata FROM chatbot_messages
		WHERE conversation_id=$1 AND role='ASSISTANT' AND metadata ? 'searchMetadata'
		ORDER BY created_at DESC, id LIMIT 10`, convID)
	if err != nil {
		return err
	}
	for rows.Next() {
		var meta []byte
		if err := rows.Scan(&meta); err != nil {
			rows.Close()
			return err
		}
		var m struct {
			SM struct {
				Keywords []string `json:"keywords"`
				Category *string  `json:"category"`
				MaxPrice *float64 `json:"maxPrice"`
				MinPrice *float64 `json:"minPrice"`
			} `json:"searchMetadata"`
		}
		if json.Unmarshal(meta, &m) != nil {
			continue
		}
		p.Keywords = m.SM.Keywords
		if m.SM.Category != nil {
			p.Category = *m.SM.Category
		}
		if _, has := a["new_max_price"]; !has {
			p.MaxPrice = m.SM.MaxPrice
		}
		if _, has := a["new_min_price"]; !has {
			p.MinPrice = m.SM.MinPrice
		}
		break
	}
	rows.Close()

	msg := "Here are your refined results:"
	switch typ {
	case "filter_price":
		if v, ok := argNum(a, "new_max_price"); ok {
			p.MaxPrice = v
		}
		if v, ok := argNum(a, "new_min_price"); ok {
			p.MinPrice = v
		}
		f := ""
		switch {
		case p.MinPrice != nil && p.MaxPrice != nil:
			f = fmt.Sprintf(" between $%.0f and $%.0f", *p.MinPrice, *p.MaxPrice)
		case p.MaxPrice != nil:
			f = fmt.Sprintf(" under $%.0f", *p.MaxPrice)
		case p.MinPrice != nil:
			f = fmt.Sprintf(" over $%.0f", *p.MinPrice)
		}
		msg = "Here are the results" + f + ":"
	case "filter_condition":
		if v, ok := argStr(a, "new_condition"); ok {
			p.Condition = v
		}
		msg = "Here are items in the condition you specified:"
	case "filter_category":
		if v, ok := argStr(a, "new_category"); ok {
			p.Category = v
		}
		msg = "Here are items in the selected category:"
	case "sort_results":
		msg = "Here are the sorted results:"
	case "narrow_keywords":
		if extra, ok := argList(a, "additional_keywords"); ok {
			p.Keywords = append(extra, p.Keywords...)
		}
		msg = "Here are more specific results:"
	}

	all, err := s.activeListings(ctx)
	if err != nil {
		return err
	}
	found := Search(all, p, s.now())
	if sortBy, _ := argStr(a, "sort_by"); sortBy != "" {
		sortListings(found, sortBy)
	}
	if len(found) == 0 {
		resp.Message = "No items match your refined criteria. Would you like to adjust the filters?"
		resp.Suggestions = []string{"Remove filters", "Try different criteria", "Start a new search"}
		return nil
	}
	s.fillResults(resp, found, p, message)
	resp.Message = msg
	resp.Suggestions = []string{"Refine further", "Contact a seller", "Start new search"}
	return nil
}

func sortListings(l []Listing, by string) {
	switch by {
	case "price_low":
		sort.SliceStable(l, func(i, j int) bool { return l[i].Price < l[j].Price })
	case "price_high":
		sort.SliceStable(l, func(i, j int) bool { return l[i].Price > l[j].Price })
	case "newest":
		sort.SliceStable(l, func(i, j int) bool { return l[i].CreatedAt.After(l[j].CreatedAt) })
	}
}

// activeListings loads the searchable inventory: active listings whose seller
// is neither suspended nor deleted, newest first.
func (s *Service) activeListings(ctx context.Context) ([]Listing, error) {
	rows, err := s.pool.Query(ctx, `
SELECT l.id, l.title, COALESCE(l.description,''), l.price::text, l.category, l.condition, l.created_at,
       u.id, u.username, u.full_name, COALESCE(u.is_verified,false),
       COALESCE((SELECT i.image_url FROM listing_images i WHERE i.listing_id = l.id ORDER BY i.display_order, i.id LIMIT 1),'')
FROM listings l JOIN users u ON u.id = l.seller_id
WHERE l.status = 'ACTIVE' AND COALESCE(u.suspended,false) = false AND COALESCE(u.deleted,false) = false
ORDER BY l.created_at DESC, l.id
LIMIT 5000`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Listing
	for rows.Next() {
		var l Listing
		var created *time.Time
		if err := rows.Scan(&l.ID, &l.Title, &l.Description, &l.PriceText, &l.Category, &l.Condition, &created,
			&l.SellerID, &l.SellerName, &l.SellerFull, &l.Verified, &l.ImageURL); err != nil {
			return nil, err
		}
		if created != nil {
			l.CreatedAt = *created
		}
		l.Price, _ = strconv.ParseFloat(l.PriceText, 64)
		if math.IsNaN(l.Price) {
			l.Price = 0
		}
		out = append(out, l)
	}
	return out, rows.Err()
}
