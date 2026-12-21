// Package chatbot implements the marketplace assistant: intent detection via
// Gemini function calling (with a keyword fallback when no key is configured),
// listing search/ranking, and conversation persistence.
package chatbot

import (
	"math"
	"regexp"
	"sort"
	"strings"
	"time"
	"unicode/utf8"
)

// Listing is the slice of a listing the search code needs.
type Listing struct {
	ID          string
	Title       string
	Description string
	PriceText   string
	Price       float64
	Category    string
	Condition   string
	CreatedAt   time.Time
	ImageURL    string
	SellerID    string
	SellerName  string
	SellerFull  string
	Verified    bool
}

// Params are the extracted search criteria.
type Params struct {
	Keywords   []string
	Category   string
	MinPrice   *float64
	MaxPrice   *float64
	CourseCode string
	Condition  string
}

func (p Params) hasPriceRange() bool { return p.MinPrice != nil || p.MaxPrice != nil }

var categoryAliases = map[string][]string{
	"textbooks":     {"textbooks", "TEXTBOOKS", "book", "books"},
	"electronics":   {"electronics", "GADGETS", "electronic", "gadget", "tech"},
	"furniture":     {"furniture", "NON_ESSENTIALS", "furnishings"},
	"clothing":      {"clothing", "clothes", "apparel"},
	"entertainment": {"entertainment", "games", "gaming"},
	"sports":        {"sports", "outdoor", "outdoors", "sport"},
}

type semanticGroup struct {
	key      string
	synonyms []string
}

var semanticGroups = []semanticGroup{
	{"laptop", []string{"notebook", "computer", "pc", "macbook"}},
	{"phone", []string{"smartphone", "mobile", "iphone", "android"}},
	{"book", []string{"textbook", "manual", "guide", "text"}},
	{"desk", []string{"table", "workstation"}},
	{"chair", []string{"seat", "stool"}},
}

var courseCodeRe = regexp.MustCompile(`(?i)^([A-Z]{2,4})\s*(\d{3})$`)
var courseCodeInKeywordRe = regexp.MustCompile(`[A-Z]{2,4}\s*\d{3}`)

// NormalizeCourseCode turns "cmpe202" / "CMPE 202" into "CMPE 202".
func NormalizeCourseCode(code string) string {
	code = strings.TrimSpace(code)
	if m := courseCodeRe.FindStringSubmatch(code); m != nil {
		return strings.ToUpper(m[1]) + " " + m[2]
	}
	return strings.ToUpper(code)
}

func cents(f float64) int64 { return int64(math.Round(f * 100)) }

func firstN(s string, n int) string {
	if utf8.RuneCountInString(s) <= n {
		return s
	}
	return string([]rune(s)[:n])
}

func categoryMatches(searchCat, listingCat string) bool {
	sc := strings.ToLower(strings.TrimSpace(searchCat))
	lc := strings.ToLower(strings.TrimSpace(listingCat))
	if lc == sc || strings.Contains(lc, sc) || strings.Contains(sc, lc) {
		return true
	}
	if aliases, ok := categoryAliases[sc]; ok {
		for _, a := range aliases {
			la := strings.ToLower(a)
			if strings.Contains(lc, la) || strings.Contains(la, lc) {
				return true
			}
		}
	}
	return false
}

func semanticMatch(keyword, text string) bool {
	kw := strings.ToLower(keyword)
	for _, g := range semanticGroups {
		inGroup := g.key == kw
		for _, s := range g.synonyms {
			if s == kw {
				inGroup = true
			}
		}
		if inGroup {
			for _, s := range g.synonyms {
				if strings.Contains(text, s) {
					return true
				}
			}
			return strings.Contains(text, g.key)
		}
	}
	return false
}

func cleanKeywords(in []string) []string {
	var out []string
	for _, k := range in {
		if k = strings.TrimSpace(k); k != "" {
			out = append(out, k)
		}
	}
	return out
}

// Search filters and ranks listings. The input slice should already be in
// newest-first order; ties in relevance keep that order.
func Search(all []Listing, p Params, now time.Time) []Listing {
	keywords := cleanKeywords(p.Keywords)
	if len(keywords) == 0 && strings.TrimSpace(p.Category) == "" {
		return nil
	}
	list := make([]Listing, 0, len(all))
	list = append(list, all...)

	filter := func(keep func(Listing) bool) {
		out := list[:0]
		for _, l := range list {
			if keep(l) {
				out = append(out, l)
			}
		}
		list = out
	}

	if strings.TrimSpace(p.Category) != "" {
		filter(func(l Listing) bool { return categoryMatches(p.Category, l.Category) })
	}
	if p.hasPriceRange() {
		filter(func(l Listing) bool {
			c := cents(l.Price)
			if p.MinPrice != nil && c < cents(*p.MinPrice) {
				return false
			}
			if p.MaxPrice != nil && c > cents(*p.MaxPrice) {
				return false
			}
			return true
		})
	}
	if strings.TrimSpace(p.CourseCode) != "" {
		norm := strings.ToUpper(NormalizeCourseCode(p.CourseCode))
		compact := strings.ReplaceAll(norm, " ", "")
		filter(func(l Listing) bool {
			text := strings.ToUpper(l.Title + " " + l.Description)
			return strings.Contains(text, norm) || strings.Contains(text, compact)
		})
	}
	if len(keywords) > 0 {
		filter(func(l Listing) bool {
			text := strings.ToLower(l.Title + " " + l.Description + " " + l.Category)
			for _, k := range keywords {
				lk := strings.ToLower(k)
				if strings.Contains(text, lk) {
					return true
				}
				if utf8.RuneCountInString(lk) > 3 && strings.Contains(text, firstN(lk, 4)) {
					return true
				}
				if semanticMatch(k, text) {
					return true
				}
			}
			return false
		})
	}
	if strings.TrimSpace(p.Condition) != "" {
		filter(func(l Listing) bool { return p.Condition == l.Condition })
	}

	type scored struct {
		l Listing
		s float64
	}
	sc := make([]scored, len(list))
	for i, l := range list {
		sc[i] = scored{l, Relevance(l, keywords, now)}
	}
	sort.SliceStable(sc, func(i, j int) bool { return sc[i].s > sc[j].s })
	out := make([]Listing, len(sc))
	for i := range sc {
		out[i] = sc[i].l
	}
	return out
}

// Relevance scores a listing against the keywords (higher is better).
func Relevance(l Listing, keywords []string, now time.Time) float64 {
	if len(keywords) == 0 {
		return 0
	}
	score := 0.0
	title := strings.ToLower(l.Title)
	desc := strings.ToLower(l.Description)
	cat := strings.ToLower(l.Category)
	for _, k := range keywords {
		lk := strings.ToLower(k)
		if strings.Contains(title, lk) {
			if title == lk {
				score += 5
			} else {
				score += 3
			}
		} else if utf8.RuneCountInString(lk) > 3 && strings.Contains(title, firstN(lk, 4)) {
			score += 1.5
		}
		if strings.Contains(desc, lk) {
			score += 1.5
		}
		if strings.Contains(cat, lk) || strings.Contains(lk, cat) {
			score += 1
		}
	}
	upper := strings.ToUpper(title + " " + desc)
	for _, k := range keywords {
		if courseCodeInKeywordRe.MatchString(k) && strings.Contains(upper, strings.ToUpper(NormalizeCourseCode(k))) {
			score += 4
		}
	}
	if l.Condition == "NEW" || l.Condition == "LIKE_NEW" {
		score += 0.5
	}
	if !l.CreatedAt.IsZero() && now.Sub(l.CreatedAt) < 7*24*time.Hour {
		score += 0.3
	}
	return score
}
