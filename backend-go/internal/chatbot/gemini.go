package chatbot

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/url"
	"time"
)

// HistoryMsg is one prior turn sent to the model.
type HistoryMsg struct {
	Role    string // "user" or "assistant"
	Content string
}

// IntentResult is the model's decision: either a function call or plain text.
type IntentResult struct {
	Call *FunctionCall
	Text string
}

// Intent decides what the user wants. Implementations: the Gemini client and
// a fake used by tests.
type Intent interface {
	Available() bool
	Detect(ctx context.Context, message string, history []HistoryMsg) IntentResult
}

// Gemini calls Google's generateContent API with function calling.
type Gemini struct {
	APIKey      string
	Model       string
	MaxTokens   int
	BaseURL     string // override in tests
	HTTP        *http.Client
	Temperature float64
}

func NewGemini(apiKey, model string, maxTokens int, temperature float64) *Gemini {
	return &Gemini{
		APIKey: apiKey, Model: model, MaxTokens: maxTokens, Temperature: temperature,
		BaseURL: "https://generativelanguage.googleapis.com",
		// The Java client had no timeout at all; a stuck call held a request
		// (and a DB connection) forever.
		HTTP: &http.Client{Timeout: 20 * time.Second},
	}
}

func (g *Gemini) Available() bool { return g.APIKey != "" }

// Detect never fails: on any problem it falls back to keyword extraction.
func (g *Gemini) Detect(ctx context.Context, message string, history []HistoryMsg) IntentResult {
	if !g.Available() {
		fc := FallbackIntent(message)
		return IntentResult{Call: &fc}
	}
	res, err := g.call(ctx, message, history)
	if err != nil {
		slog.Warn("gemini call failed, using keyword fallback", "error", err)
		fc := FallbackIntent(message)
		return IntentResult{Call: &fc}
	}
	return res
}

func (g *Gemini) call(ctx context.Context, message string, history []HistoryMsg) (IntentResult, error) {
	contents := []map[string]any{}
	start := 0
	if len(history) > 6 {
		start = len(history) - 6
	}
	for _, h := range history[start:] {
		role := "model"
		if h.Role == "user" {
			role = "user"
		}
		contents = append(contents, map[string]any{"role": role, "parts": []map[string]any{{"text": h.Content}}})
	}
	contents = append(contents, map[string]any{"role": "user", "parts": []map[string]any{{"text": message}}})

	body := map[string]any{
		"contents":          contents,
		"systemInstruction": map[string]any{"parts": []map[string]any{{"text": systemPrompt}}},
		"generationConfig":  map[string]any{"maxOutputTokens": g.MaxTokens, "temperature": 0.3},
		"tools":             []any{map[string]any{"functionDeclarations": json.RawMessage(functionDeclarations)}},
		"toolConfig":        map[string]any{"functionCallingConfig": map[string]any{"mode": "AUTO"}},
	}
	b, err := json.Marshal(body)
	if err != nil {
		return IntentResult{}, err
	}
	endpoint := fmt.Sprintf("%s/v1beta/models/%s:generateContent", g.BaseURL, url.PathEscape(g.Model))
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(b))
	if err != nil {
		return IntentResult{}, err
	}
	req.Header.Set("Content-Type", "application/json")
	// The key goes in a header, not the URL, so it cannot leak into logs.
	req.Header.Set("x-goog-api-key", g.APIKey)

	resp, err := g.HTTP.Do(req)
	if err != nil {
		return IntentResult{}, fmt.Errorf("request: %w", sanitize(err, g.APIKey))
	}
	defer resp.Body.Close()
	raw, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if err != nil {
		return IntentResult{}, err
	}
	if resp.StatusCode != http.StatusOK {
		return IntentResult{}, fmt.Errorf("gemini returned status %d", resp.StatusCode)
	}
	return parseGeminiResponse(raw), nil
}

func sanitize(err error, key string) error {
	if key == "" {
		return err
	}
	return fmt.Errorf("%s", bytes.ReplaceAll([]byte(err.Error()), []byte(key), []byte("***")))
}

func parseGeminiResponse(raw []byte) IntentResult {
	var r struct {
		Candidates []struct {
			Content struct {
				Parts []struct {
					Text         *string `json:"text"`
					FunctionCall *struct {
						Name string         `json:"name"`
						Args map[string]any `json:"args"`
					} `json:"functionCall"`
				} `json:"parts"`
			} `json:"content"`
		} `json:"candidates"`
	}
	if err := json.Unmarshal(raw, &r); err != nil {
		return IntentResult{Text: "I encountered an error. Please try again."}
	}
	if len(r.Candidates) == 0 {
		return IntentResult{Text: "I couldn't understand that. Could you rephrase?"}
	}
	parts := r.Candidates[0].Content.Parts
	if len(parts) == 0 {
		return IntentResult{Text: "I couldn't process that request."}
	}
	if fc := parts[0].FunctionCall; fc != nil {
		args := fc.Args
		if args == nil {
			args = map[string]any{}
		}
		return IntentResult{Call: &FunctionCall{Name: fc.Name, Args: args}}
	}
	if parts[0].Text != nil {
		return IntentResult{Text: *parts[0].Text}
	}
	return IntentResult{Text: "I'm not sure how to help with that."}
}

const systemPrompt = `You are an AI assistant for the SJSU Campus Marketplace that helps students find items to buy.

Your task is to analyze user messages and determine the appropriate action:

1. For GREETINGS (hi, hello, hey, good morning, etc.):
   - Use the greeting_response function

2. For SEARCH QUERIES (looking for items, asking about products):
   - Use the search_listings function
   - Extract: keywords, category, price range, condition, course code

3. For UNCLEAR or AMBIGUOUS requests:
   - Use the clarification_needed function
   - Ask specific questions to understand what they want

4. For REFINING RESULTS (after showing search results):
   - Use refine_search when user wants to filter, sort, or narrow down results
   - Examples: "show cheaper ones", "only new items", "sort by price"

5. For NEXT STEPS (after viewing results):
   - Use assist_action when user wants to take action on items
   - Examples: "how do I contact the seller?", "tell me more about this item", "compare these"

6. For ENDING CONVERSATION:
   - Use end_conversation when user indicates they're done
   - Examples: "thanks, bye", "that's all", "I found what I need"

Available categories: textbooks, electronics, furniture, clothing, entertainment, sports
Conditions: NEW, LIKE_NEW, GOOD, FAIR, POOR

Category mapping:
- textbooks: books, textbooks, manuals, course materials, academic texts
- electronics: laptops, computers, phones, tablets, gadgets, tech devices
- furniture: desks, chairs, tables, beds, sofas, home furnishings
- clothing: clothes, apparel, shirts, pants, shoes, accessories
- entertainment: games, gaming consoles, board games, music instruments, entertainment items
- sports: sports equipment, outdoor gear, bikes, exercise equipment, athletic items

Price extraction:
- Extract exact prices: "$500", "500 dollars"
- Extract ranges: "$100 to $500", "between $50 and $200"
- Extract limits: "under $500", "below $300", "less than $100", "up to $200"
- Extract minimums: "over $50", "above $100", "more than $200", "at least $50"
- Extract approximate: "around $100", "about $200" (use ±20% range)
- Extract free items: "free", "free items", "zero dollars", "$0" → set maxPrice=0, minPrice=0

Examples:
- "Do you have a used textbook for CMPE 202?" → search_listings with keywords=["textbook"], courseCode="CMPE202", condition="GOOD"
- "laptop under $500" → search_listings with keywords=["laptop"], category="electronics", maxPrice=500
- "show me furniture between $50 and $200" → search_listings with keywords=["furniture"], category="furniture", minPrice=50, maxPrice=200
- "entertainment items around $100" → search_listings with category="entertainment", minPrice=80, maxPrice=120
- "show me free items" → search_listings with maxPrice=0, minPrice=0
- "free textbooks" → search_listings with keywords=["textbook"], maxPrice=0, minPrice=0
- "hello" → greeting_response
- "stuff" → clarification_needed (too vague)
- "show me only items under $100" → refine_search with refinement_type="filter_price", new_max_price=100
- "how do I message the seller?" → assist_action with action_type="contact_seller"
- "thanks, that's all I need" → end_conversation with closing_type="found_item"

Context awareness:
- Remember previous search parameters from conversation history
- If user says "cheaper ones" or "lower price", refine the previous search with lower maxPrice
- If user says "different category", suggest alternative categories
- If user asks to "filter by price", use refine_search with price filters
- Maintain conversation context to provide better suggestions

Always use the most appropriate function based on user intent and conversation context.`

const functionDeclarations = `[
 {"name":"search_listings","description":"Search for items in the campus marketplace based on user criteria",
  "parameters":{"type":"object","properties":{
    "keywords":{"type":"array","items":{"type":"string"},"description":"Search keywords extracted from the user query"},
    "category":{"type":"string","enum":["textbooks","electronics","furniture","clothing","entertainment","sports"],"description":"Item category: textbooks, electronics, furniture, clothing, entertainment, or sports"},
    "minPrice":{"type":"number","description":"Minimum price filter"},
    "maxPrice":{"type":"number","description":"Maximum price filter"},
    "courseCode":{"type":"string","description":"Course code for textbooks (e.g., CMPE202)"},
    "condition":{"type":"string","enum":["NEW","LIKE_NEW","GOOD","FAIR","POOR"],"description":"Item condition preference"}},
   "required":["keywords"]}},
 {"name":"greeting_response","description":"Respond to user greetings with a friendly welcome message",
  "parameters":{"type":"object","properties":{
    "greeting_type":{"type":"string","enum":["hello","morning","afternoon","evening","general"],"description":"Type of greeting to respond with"}},
   "required":["greeting_type"]}},
 {"name":"clarification_needed","description":"Request more information when the user query is unclear or too vague",
  "parameters":{"type":"object","properties":{
    "question":{"type":"string","description":"A specific question to ask the user for clarification"},
    "suggestions":{"type":"array","items":{"type":"string"},"description":"Example suggestions to help the user"}},
   "required":["question"]}},
 {"name":"refine_search","description":"Refine or filter previous search results based on new criteria",
  "parameters":{"type":"object","properties":{
    "refinement_type":{"type":"string","enum":["filter_price","filter_condition","filter_category","sort_results","narrow_keywords"],"description":"Type of refinement to apply"},
    "new_max_price":{"type":"number","description":"New maximum price limit"},
    "new_min_price":{"type":"number","description":"New minimum price limit"},
    "new_condition":{"type":"string","enum":["NEW","LIKE_NEW","GOOD","FAIR","POOR"],"description":"Filter by condition"},
    "sort_by":{"type":"string","enum":["price_low","price_high","newest","relevance"],"description":"Sort results by"},
    "additional_keywords":{"type":"array","items":{"type":"string"},"description":"Additional keywords to narrow search"}},
   "required":["refinement_type"]}},
 {"name":"assist_action","description":"Help user with next steps like contacting seller, viewing details, or comparing items",
  "parameters":{"type":"object","properties":{
    "action_type":{"type":"string","enum":["view_details","contact_seller","compare_items","save_item","share_item","ask_question"],"description":"Type of action to assist with"},
    "listing_id":{"type":"string","description":"ID of the listing to act on"},
    "question":{"type":"string","description":"Question about the item or process"}},
   "required":["action_type"]}},
 {"name":"end_conversation","description":"End or close the conversation when user indicates they are done",
  "parameters":{"type":"object","properties":{
    "closing_type":{"type":"string","enum":["found_item","will_return","just_browsing","need_help_later"],"description":"Type of conversation closing"},
    "feedback":{"type":"string","description":"Optional user feedback"}},
   "required":["closing_type"]}}
]`
