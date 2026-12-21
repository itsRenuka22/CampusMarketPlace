// Package httpx holds the HTTP plumbing shared by every handler: JSON/text
// responses, the wire types the React client depends on (zone-less timestamps,
// scale-preserving decimals, Spring-style pages) and middleware.
package httpx

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/netip"
	"regexp"
	"strings"
	"time"
)

// ---------------------------------------------------------------------------
// Wire types
// ---------------------------------------------------------------------------

// Time marshals like Java's LocalDateTime: ISO-8601 without a zone, with the
// fractional seconds trimmed of trailing zeros (2025-10-06T16:59:30.466825).
// The client appends "Z", so values are always UTC.
type Time time.Time

func (t Time) MarshalJSON() ([]byte, error) {
	return []byte(`"` + time.Time(t).UTC().Format("2006-01-02T15:04:05.999999999") + `"`), nil
}

// TimePtr converts a nullable DB timestamp into a nullable JSON value.
func TimePtr(t *time.Time) *Time {
	if t == nil {
		return nil
	}
	v := Time(*t)
	return &v
}

// Decimal is a numeric(38,2) value kept as text so JSON output keeps its scale
// (80.00 stays 80.00 instead of becoming 80).
type Decimal string

var decimalRe = regexp.MustCompile(`^-?\d{1,36}(\.\d{1,12})?$`)

func (d Decimal) MarshalJSON() ([]byte, error) {
	if d == "" {
		return []byte("null"), nil
	}
	return []byte(d), nil
}

func (d *Decimal) UnmarshalJSON(b []byte) error {
	s := strings.TrimSpace(string(b))
	if s == "null" {
		*d = ""
		return nil
	}
	s = strings.Trim(s, `"`)
	if !decimalRe.MatchString(s) {
		return fmt.Errorf("invalid number %q", s)
	}
	*d = Decimal(s)
	return nil
}

// Page reproduces the JSON shape of Spring Data's Page, which the client reads.
type Page struct {
	Content          any      `json:"content"`
	Pageable         Pageable `json:"pageable"`
	Last             bool     `json:"last"`
	TotalPages       int      `json:"totalPages"`
	TotalElements    int64    `json:"totalElements"`
	First            bool     `json:"first"`
	Size             int      `json:"size"`
	Number           int      `json:"number"`
	Sort             Sort     `json:"sort"`
	NumberOfElements int      `json:"numberOfElements"`
	Empty            bool     `json:"empty"`
}

type Pageable struct {
	PageNumber int  `json:"pageNumber"`
	PageSize   int  `json:"pageSize"`
	Sort       Sort `json:"sort"`
	Offset     int  `json:"offset"`
	Paged      bool `json:"paged"`
	Unpaged    bool `json:"unpaged"`
}

type Sort struct {
	Sorted   bool `json:"sorted"`
	Empty    bool `json:"empty"`
	Unsorted bool `json:"unsorted"`
}

func NewPage(content any, count int, page, size int, total int64) Page {
	s := Sort{Sorted: false, Empty: true, Unsorted: true}
	pages := 0
	if size > 0 {
		pages = int((total + int64(size) - 1) / int64(size))
	}
	return Page{
		Content:          content,
		Pageable:         Pageable{PageNumber: page, PageSize: size, Sort: s, Offset: page * size, Paged: true},
		Last:             page+1 >= pages,
		TotalPages:       pages,
		TotalElements:    total,
		First:            page == 0,
		Size:             size,
		Number:           page,
		Sort:             s,
		NumberOfElements: count,
		Empty:            count == 0,
	}
}

// ---------------------------------------------------------------------------
// Responses
// ---------------------------------------------------------------------------

func JSON(w http.ResponseWriter, status int, v any) {
	b, err := json.Marshal(v)
	if err != nil {
		http.Error(w, "serialization error", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_, _ = w.Write(b)
}

// Text writes a text/plain error or confirmation message. Most controller
// errors of the original API were plain text and the UI shows them verbatim.
func Text(w http.ResponseWriter, status int, msg string) {
	w.Header().Set("Content-Type", "text/plain;charset=UTF-8")
	w.WriteHeader(status)
	_, _ = io.WriteString(w, msg)
}

// SpringError writes the JSON error body Spring Boot produced for framework
// level failures (404, 405, 403, 400 ...). A "message" field is included
// because the client prefers it when present.
func SpringError(w http.ResponseWriter, r *http.Request, status int, message string) {
	body := map[string]any{
		"timestamp": time.Now().UTC().Format("2006-01-02T15:04:05.000+00:00"),
		"status":    status,
		"error":     http.StatusText(status),
		"path":      r.URL.Path,
	}
	if message != "" {
		body["message"] = message
	}
	JSON(w, status, body)
}

func NoContent(w http.ResponseWriter) { w.WriteHeader(http.StatusNoContent) }

// OK writes an empty 200.
func OK(w http.ResponseWriter) { w.WriteHeader(http.StatusOK) }

// ---------------------------------------------------------------------------
// Request helpers
// ---------------------------------------------------------------------------

// DecodeJSON reads a JSON body (max 1 MiB). On failure it has already written
// the 400 response and returns false.
func DecodeJSON(w http.ResponseWriter, r *http.Request, v any) bool {
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	dec := json.NewDecoder(r.Body)
	if err := dec.Decode(v); err != nil {
		var mbe *http.MaxBytesError
		if errors.As(err, &mbe) {
			Text(w, http.StatusRequestEntityTooLarge, "Request body too large")
			return false
		}
		if errors.Is(err, io.EOF) {
			Text(w, http.StatusBadRequest, "Malformed request: request body is missing")
			return false
		}
		Text(w, http.StatusBadRequest, "Malformed request: "+err.Error())
		return false
	}
	return true
}

// ClientIP returns the caller's address. X-Forwarded-For is only believed when
// the request really came from a proxy on a private/loopback address (the load
// balancer or the frontend container); then the last entry is the one that
// proxy appended itself. A direct connection from the internet could put
// anything in that header, so it is ignored there.
func ClientIP(r *http.Request) string {
	peer := r.RemoteAddr
	if h, _, err := net.SplitHostPort(peer); err == nil {
		peer = h
	}
	if addr, err := netip.ParseAddr(strings.Trim(peer, "[]")); err == nil {
		addr = addr.Unmap()
		if addr.IsPrivate() || addr.IsLoopback() || addr.IsLinkLocalUnicast() {
			if xff := r.Header.Get("X-Forwarded-For"); xff != "" {
				parts := strings.Split(xff, ",")
				if ip := strings.TrimSpace(parts[len(parts)-1]); ip != "" {
					return ip
				}
			}
		}
	}
	return strings.Trim(peer, "[]")
}
