package chatbot

import (
	"regexp"
	"strconv"
	"strings"
)

// FunctionCall is what the intent step produces, whether it came from Gemini
// or from the keyword fallback. Args mirror Gemini's function arguments.
type FunctionCall struct {
	Name string
	Args map[string]any
}

var greetingPhrases = []string{"hi", "hello", "hey", "greetings", "good morning", "good afternoon",
	"good evening", "howdy", "hola", "sup", "what's up"}

var stopWords = toSet("a", "an", "and", "or", "but", "in", "on", "at", "to", "for", "of", "with", "by", "is", "are",
	"was", "were", "be", "been", "have", "has", "had", "do", "does", "did", "will", "would", "could", "should", "may",
	"might", "can", "the", "this", "that", "these", "those", "i", "you", "he", "she", "it", "we", "they", "me", "him",
	"her", "us", "them", "my", "your", "looking", "want", "need", "find", "get", "buy", "search", "show", "any",
	// price words: handled by the price extractor, they are not search terms
	"under", "below", "less", "than", "max", "maximum", "up", "over", "above", "least", "around", "about",
	"dollars", "dollar", "bucks", "between", "price", "there", "please")

func toSet(words ...string) map[string]bool {
	m := make(map[string]bool, len(words))
	for _, w := range words {
		m[w] = true
	}
	return m
}

var (
	greetingRe = regexp.MustCompile(`\b(?:` + strings.Join(greetingPhrases, "|") + `)\b`)
	// "under $500", "below 300", "max 200", "up to $50"
	maxPriceRe = regexp.MustCompile(`(?i)(?:under|below|less than|max|maximum|up to)\s*\$?(\d+(?:\.\d+)?)`)
	// a bare "$500" is treated as a ceiling when nothing else says otherwise
	bareDollarRe = regexp.MustCompile(`\$\s*(\d+(?:\.\d+)?)`)
	minPriceRe   = regexp.MustCompile(`(?i)(?:over|above|more than|at least|min|minimum)\s*\$?(\d+(?:\.\d+)?)`)
	betweenRe    = regexp.MustCompile(`(?i)between\s*\$?(\d+(?:\.\d+)?)\s*(?:and|to|-)\s*\$?(\d+(?:\.\d+)?)`)
	priceTokRe   = regexp.MustCompile(`(?i)(?:between\s*)?\$?\d+(?:\.\d+)?(?:\s*(?:and|to|-)\s*\$?\d+(?:\.\d+)?)?`)
)

func parseF(s string) *float64 {
	f, err := strconv.ParseFloat(s, 64)
	if err != nil {
		return nil
	}
	return &f
}

// ExtractPrice finds price limits in free text.
func ExtractPrice(msg string) (min, max *float64) {
	if m := betweenRe.FindStringSubmatch(msg); m != nil {
		return parseF(m[1]), parseF(m[2])
	}
	if m := minPriceRe.FindStringSubmatch(msg); m != nil {
		min = parseF(m[1])
	}
	if m := maxPriceRe.FindStringSubmatch(msg); m != nil {
		max = parseF(m[1])
	}
	if min == nil && max == nil {
		if m := bareDollarRe.FindStringSubmatch(msg); m != nil {
			max = parseF(m[1])
		}
	}
	return min, max
}

func inferCategory(keywords []string) string {
	type cat struct {
		name  string
		terms []string
	}
	cats := []cat{
		{"textbooks", []string{"textbook", "book", "study", "course", "manual", "guide"}},
		{"electronics", []string{"laptop", "computer", "phone", "tablet", "electronic", "gadget", "tech", "device"}},
		{"furniture", []string{"desk", "chair", "furniture", "lamp", "decor", "sofa", "couch", "table", "bed"}},
		{"clothing", []string{"clothing", "clothes", "shirt", "pants", "jeans", "shoes", "apparel", "jacket"}},
		{"entertainment", []string{"game", "gaming", "console", "entertainment", "music", "instrument"}},
		{"sports", []string{"sport", "outdoor", "bike", "bicycle", "exercise", "gym"}},
	}
	for _, k := range keywords {
		lk := strings.ToLower(k)
		for _, c := range cats {
			for _, t := range c.terms {
				if strings.Contains(lk, t) {
					return c.name
				}
			}
		}
	}
	return ""
}

// FallbackIntent is used when no Gemini key is configured or the call fails.
func FallbackIntent(message string) FunctionCall {
	lower := strings.ToLower(strings.TrimSpace(message))
	min, max := ExtractPrice(lower)

	// Strip price expressions before tokenizing so "$500" is not a search term.
	textOnly := priceTokRe.ReplaceAllString(lower, " ")
	var keywords []string
	for _, w := range strings.Fields(textOnly) {
		w = strings.Trim(w, ".,!?;:()\"'")
		if len([]rune(w)) > 2 && !stopWords[w] && !greetingRe.MatchString(w) {
			keywords = append(keywords, w)
		}
	}

	if greetingRe.MatchString(lower) && len(keywords) == 0 {
		return FunctionCall{"greeting_response", map[string]any{"greeting_type": "general"}}
	}
	if len(keywords) == 0 {
		return FunctionCall{"clarification_needed", map[string]any{
			"question":    "What kind of item are you looking for?",
			"suggestions": []any{"Textbooks", "Electronics", "Furniture", "School supplies"},
		}}
	}
	args := map[string]any{"keywords": toAnyList(keywords)}
	if c := inferCategory(keywords); c != "" {
		args["category"] = c
	}
	if max != nil {
		args["maxPrice"] = *max
	}
	if min != nil {
		args["minPrice"] = *min
	}
	return FunctionCall{"search_listings", args}
}

func toAnyList(in []string) []any {
	out := make([]any, len(in))
	for i, s := range in {
		out[i] = s
	}
	return out
}
