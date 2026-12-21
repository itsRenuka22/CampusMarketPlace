package server_test

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"net/textproto"
	"net/url"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/itsrenuka22/campusmarketplace/backend-go/internal/auth"
	"github.com/itsrenuka22/campusmarketplace/backend-go/internal/chatbot"
	"github.com/itsrenuka22/campusmarketplace/backend-go/internal/config"
	"github.com/itsrenuka22/campusmarketplace/backend-go/internal/db"
	"github.com/itsrenuka22/campusmarketplace/backend-go/internal/server"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// These tests run the real HTTP stack against a real PostgreSQL. Point
// TEST_DATABASE_URL at a server where the user may create databases, e.g.
//   TEST_DATABASE_URL=postgres://postgres@localhost:5432/postgres go test ./...
// Without it they are skipped.

type env struct {
	t    *testing.T
	srv  *httptest.Server
	pool *pgxpool.Pool
	cfg  *config.Config
}

func setup(t *testing.T) *env {
	t.Helper()
	base := os.Getenv("TEST_DATABASE_URL")
	if base == "" {
		t.Skip("TEST_DATABASE_URL not set")
	}
	ctx := context.Background()
	admin, err := pgx.Connect(ctx, base)
	if err != nil {
		t.Fatal(err)
	}
	name := fmt.Sprintf("cm_test_%d", time.Now().UnixNano())
	if _, err := admin.Exec(ctx, "CREATE DATABASE "+name); err != nil {
		t.Fatal(err)
	}
	u, err := url.Parse(base)
	if err != nil {
		t.Fatal(err)
	}
	u.Path = "/" + name
	cfgURL := u.String()
	pool, err := db.Connect(ctx, cfgURL)
	if err != nil {
		t.Fatal(err)
	}
	if err := db.Migrate(ctx, pool); err != nil {
		t.Fatal(err)
	}
	cfg := &config.Config{
		UploadDir: t.TempDir(), CORSAllowedOrigins: []string{"http://localhost:5173", "http://*.example.com"},
		MaxFileSize: 1 << 20, MaxRequestSize: 2 << 20, AuthSecret: []byte("test-secret-0123456789abcdef"),
		TokenTTL: time.Hour, ChatbotMaxResults: 5, ChatbotMaxHistory: 10, GeminiModel: "x",
	}
	h, closeApp := server.New(cfg, pool, chatbot.NewGemini("", "x", 100, 0.5))
	srv := httptest.NewServer(h)
	t.Cleanup(func() {
		srv.Close()
		closeApp()
		pool.Close()
		_, _ = admin.Exec(ctx, "DROP DATABASE "+name+" WITH (FORCE)")
		admin.Close(ctx)
	})
	return &env{t: t, srv: srv, pool: pool, cfg: cfg}
}

type resp struct {
	status int
	h      http.Header
	body   []byte
}

func (r resp) json() map[string]any {
	var m map[string]any
	_ = json.Unmarshal(r.body, &m)
	return m
}
func (r resp) list() []any {
	var l []any
	_ = json.Unmarshal(r.body, &l)
	return l
}
func (r resp) text() string { return string(r.body) }

func (e *env) do(method, path, token string, body any, hdr ...string) resp {
	e.t.Helper()
	var rd io.Reader
	if body != nil {
		b, _ := json.Marshal(body)
		rd = bytes.NewReader(b)
	}
	req, _ := http.NewRequest(method, e.srv.URL+path, rd)
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	for i := 0; i+1 < len(hdr); i += 2 {
		req.Header.Set(hdr[i], hdr[i+1])
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		e.t.Fatal(err)
	}
	defer res.Body.Close()
	b, _ := io.ReadAll(res.Body)
	return resp{res.StatusCode, res.Header, b}
}

func (e *env) want(r resp, status int, msg string) {
	e.t.Helper()
	if r.status != status {
		e.t.Fatalf("%s: got status %d, want %d; body=%s", msg, r.status, status, r.body)
	}
}

// signup registers a user and returns (id, token).
func (e *env) signup(username string) (string, string) {
	e.t.Helper()
	r := e.do("POST", "/api/users/register", "", map[string]any{
		"username": username, "email": username + "@sjsu.edu", "fullName": strings.Title(username) + " Test", "password": "password123",
	})
	e.want(r, 201, "register "+username)
	m := r.json()
	return m["user"].(map[string]any)["id"].(string), m["token"].(string)
}

func (e *env) makeAdmin() (string, string) {
	e.t.Helper()
	id, tok := e.signup("boss")
	if _, err := e.pool.Exec(context.Background(), `UPDATE users SET role='ADMIN' WHERE id=$1`, id); err != nil {
		e.t.Fatal(err)
	}
	return id, tok
}

func (e *env) newListing(tok, title string, price any) map[string]any {
	e.t.Helper()
	r := e.do("POST", "/api/listings", tok, map[string]any{
		"title": title, "description": "A fine " + title, "price": price, "category": "electronics", "condition": "GOOD", "location": "Campus",
	})
	e.want(r, 200, "create listing")
	return r.json()
}

// ---------------------------------------------------------------------------

func TestBasicsAndErrorShapes(t *testing.T) {
	e := setup(t)
	r := e.do("GET", "/api/chatbot/health", "", nil)
	e.want(r, 200, "health")
	if r.json()["status"] != "healthy" {
		t.Fatalf("health body: %s", r.body)
	}
	for k, v := range map[string]string{
		"X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY",
	} {
		if r.h.Get(k) != v {
			t.Errorf("header %s = %q, want %q", k, r.h.Get(k), v)
		}
	}
	r = e.do("GET", "/api/nope", "", nil)
	e.want(r, 404, "unknown route")
	if m := r.json(); m["status"] != float64(404) || m["error"] != "Not Found" || m["path"] != "/api/nope" {
		t.Errorf("404 body: %s", r.body)
	}
	r = e.do("PATCH", "/api/chatbot/health", "", nil)
	e.want(r, 405, "wrong method")
	if r.h.Get("Allow") == "" {
		t.Error("405 without Allow header")
	}
	if r.json()["status"] != float64(405) {
		t.Errorf("405 body: %s", r.body)
	}
	// ws endpoints are not served (the old ones never delivered anything)
	e.want(e.do("GET", "/ws/info", "", nil), 404, "ws info")
}

func TestCORS(t *testing.T) {
	e := setup(t)
	pre := func(origin string) resp {
		return e.do("OPTIONS", "/api/listings", "", nil, "Origin", origin,
			"Access-Control-Request-Method", "POST", "Access-Control-Request-Headers", "authorization,content-type")
	}
	r := pre("http://localhost:5173")
	e.want(r, 200, "allowed preflight")
	if r.h.Get("Access-Control-Allow-Origin") != "http://localhost:5173" || r.h.Get("Access-Control-Allow-Credentials") != "true" {
		t.Errorf("preflight headers: %v", r.h)
	}
	if r.h.Get("Access-Control-Max-Age") != "3600" {
		t.Errorf("max-age: %v", r.h)
	}
	e.want(pre("http://app.example.com"), 200, "wildcard pattern origin")
	e.want(pre("http://evil.test"), 403, "disallowed origin")
	r = e.do("GET", "/api/chatbot/health", "", nil, "Origin", "http://evil.test")
	e.want(r, 403, "disallowed actual request")
	e.want(e.do("GET", "/api/chatbot/health", "", nil, "Origin", e.srv.URL), 200, "same-origin request")
}

func TestRegisterLoginAndTokens(t *testing.T) {
	e := setup(t)
	good := map[string]any{"username": "sam", "email": "sam@sjsu.edu", "fullName": "Sam S", "password": "password123"}
	r := e.do("POST", "/api/users/register", "", good)
	e.want(r, 201, "register")
	m := r.json()
	u := m["user"].(map[string]any)
	if u["password"] != nil || u["role"] != "USER" || u["email"] != "sam@sjsu.edu" {
		t.Errorf("user payload: %v", u)
	}
	if _, ok := u["suspendedAt"]; !ok {
		t.Error("null fields must be present in JSON")
	}
	if !strings.HasPrefix(m["token"].(string), "v1.") {
		t.Errorf("token format: %v", m["token"])
	}
	// createdAt is zone-less ISO
	if ca := u["createdAt"].(string); strings.ContainsAny(ca, "Z+") || len(ca) < 19 {
		t.Errorf("createdAt format: %s", ca)
	}

	bad := func(mod map[string]any, wantStatus int, contains string) {
		t.Helper()
		b := map[string]any{}
		for k, v := range good {
			b[k] = v
		}
		for k, v := range mod {
			b[k] = v
		}
		r := e.do("POST", "/api/users/register", "", b)
		e.want(r, wantStatus, fmt.Sprint(mod))
		if !strings.Contains(r.text(), contains) {
			t.Errorf("%v: body %q does not contain %q", mod, r.text(), contains)
		}
	}
	bad(nil, 400, "Username already exists")
	bad(map[string]any{"username": "SAM"}, 400, "Username already exists") // case-insensitive
	bad(map[string]any{"username": "other", "email": "SAM@sjsu.edu"}, 400, "Email already exists")
	bad(map[string]any{"username": "ADMIN", "email": "x@sjsu.edu"}, 400, "Username already exists") // reserved
	bad(map[string]any{"username": "z", "email": "admin@sjsu.edu"}, 400, "Username already exists")
	bad(map[string]any{"username": "z", "email": "x@sjsu.edu", "password": "short"}, 400, "Validation failed")
	bad(map[string]any{"username": "z", "email": "not-an-email"}, 400, "Validation failed")
	bad(map[string]any{"username": "z", "email": "x@sjsu.edu", "fullName": ""}, 400, "Validation failed")
	bad(map[string]any{"username": "z", "email": "x@sjsu.edu", "password": strings.Repeat("x", 80)}, 400, "72 bytes")

	// login
	r = e.do("POST", "/api/users/login", "", map[string]any{"email": "SAM@sjsu.edu", "password": "password123"})
	e.want(r, 200, "login (email is case-insensitive)")
	tok := r.json()["token"].(string)
	r = e.do("POST", "/api/users/login", "", map[string]any{"email": "sam@sjsu.edu", "password": "nope"})
	e.want(r, 401, "bad password")
	if r.text() != "Invalid credentials" || !strings.HasPrefix(r.h.Get("Content-Type"), "text/plain") {
		t.Errorf("bad login: %q %s", r.text(), r.h.Get("Content-Type"))
	}
	e.want(e.do("POST", "/api/users/login", "", map[string]any{"email": "ghost@sjsu.edu", "password": "x"}), 401, "unknown email")

	// token handling: forged / tampered / old-style tokens grant nothing
	id := u["id"].(string)
	e.want(e.do("GET", "/api/users", "token-"+id, nil), 401, "legacy token-<id> is not accepted")
	e.want(e.do("GET", "/api/users", tok+"x", nil), 401, "tampered token")
	e.want(e.do("PUT", "/api/users/"+id, "token-"+id, map[string]any{"fullName": "X"}), 401, "forged token on protected route")

	// public profile hides email, owner sees it
	r = e.do("GET", "/api/users/"+id, "", nil)
	e.want(r, 200, "public profile")
	if r.json()["email"] != nil {
		t.Errorf("anonymous sees email: %s", r.body)
	}
	r = e.do("GET", "/api/users/"+id, tok, nil)
	if r.json()["email"] != "sam@sjsu.edu" {
		t.Errorf("owner should see email: %s", r.body)
	}
	e.want(e.do("GET", "/api/users/does-not-exist", "", nil), 404, "missing user")

	// check-* endpoints
	r = e.do("GET", "/api/users/check-username?username=Sam", "", nil)
	if string(r.body) != "true" {
		t.Errorf("check-username: %s", r.body)
	}
	if string(e.do("GET", "/api/users/check-email?email=free@sjsu.edu", "", nil).body) != "false" {
		t.Error("check-email should be false")
	}
	if string(e.do("GET", "/api/users/check-username?username=admin", "", nil).body) != "true" {
		t.Error("reserved name reported as available")
	}
}

func TestAccessControl(t *testing.T) {
	e := setup(t)
	_, user := e.signup("amy")
	_, admin := e.makeAdmin()

	e.want(e.do("GET", "/api/users", "", nil), 401, "anon list users")
	e.want(e.do("GET", "/api/users", user, nil), 403, "user list users")
	r := e.do("GET", "/api/users", admin, nil)
	e.want(r, 200, "admin list users")
	if len(r.list()) != 2 {
		t.Errorf("want 2 users: %s", r.body)
	}
	for _, p := range []string{"/api/admin/users", "/api/admin/reports", "/api/admin/stats", "/api/admin/settings", "/api/admin/moderation/actions", "/api/admin/listings/all"} {
		e.want(e.do("GET", p, "", nil), 401, "anon "+p)
		e.want(e.do("GET", p, user, nil), 403, "user "+p)
		e.want(e.do("GET", p, admin, nil), 200, "admin "+p)
	}
	// X-User-ID / X-Admin-ID headers are no longer identity
	e.want(e.do("GET", "/api/admin/users", "", nil, "X-User-ID", "x", "X-Admin-ID", "y"), 401, "header identity ignored")

	// suspending yourself is refused; a suspended user can still sign in but not post
	adminID := ""
	for _, u := range e.do("GET", "/api/admin/users", admin, nil).list() {
		if u.(map[string]any)["username"] == "boss" {
			adminID = u.(map[string]any)["id"].(string)
		}
	}
	r = e.do("PUT", "/api/admin/users/"+adminID+"/suspend", admin, map[string]any{"suspended": true})
	e.want(r, 400, "self suspend")
}

func TestListingsLifecycle(t *testing.T) {
	e := setup(t)
	sellerID, seller := e.signup("sally")
	_, buyer := e.signup("bob")

	e.want(e.do("POST", "/api/listings", "", map[string]any{"title": "x"}), 400, "anon create")
	r := e.do("POST", "/api/listings", seller, map[string]any{"title": "", "price": 5, "category": "c", "condition": "GOOD", "location": "l"})
	e.want(r, 400, "validation")
	if !strings.Contains(r.text(), "Validation failed") {
		t.Errorf("body: %s", r.text())
	}
	r = e.do("POST", "/api/listings", seller, map[string]any{"title": "t", "price": -1, "category": "c", "condition": "GOOD", "location": "l"})
	e.want(r, 400, "negative price")

	l := e.newListing(seller, "Gaming Laptop", 80.5)
	id := l["id"].(string)
	if l["price"] != 80.5 || l["status"] != "ACTIVE" || l["viewCount"] != float64(0) {
		t.Errorf("listing: %v", l)
	}
	// decimal scale is kept exactly as stored (numeric(38,2))
	r = e.do("GET", "/api/listings/"+id, "", nil)
	if !bytes.Contains(r.body, []byte(`"price":80.50`)) {
		t.Errorf("price scale not preserved: %s", r.body)
	}
	// seller email only for the seller (and admins)
	if r.json()["seller"].(map[string]any)["email"] != nil {
		t.Errorf("seller email leaked to anonymous: %s", r.body)
	}
	if e.do("GET", "/api/listings/"+id, seller, nil).json()["seller"].(map[string]any)["email"] != "sally@sjsu.edu" {
		t.Error("seller should see own email")
	}
	if e.do("GET", "/api/listings/"+id, buyer, nil).json()["seller"].(map[string]any)["email"] != nil {
		t.Error("other user sees seller email")
	}

	// page shape the client reads
	pg := e.do("GET", "/api/listings?page=0&size=10", "", nil).json()
	for _, k := range []string{"content", "pageable", "last", "totalPages", "totalElements", "first", "size", "number", "sort", "numberOfElements", "empty"} {
		if _, ok := pg[k]; !ok {
			t.Errorf("page missing %q", k)
		}
	}
	if pg["totalElements"] != float64(1) || pg["first"] != true || pg["last"] != true {
		t.Errorf("page: %v", pg)
	}
	e.want(e.do("GET", "/api/listings?page=-1", "", nil), 400, "negative page")
	e.want(e.do("GET", "/api/listings?size=0", "", nil), 400, "zero size")
	e.want(e.do("GET", "/api/listings?size=abc", "", nil), 400, "bad size")
	if e.do("GET", "/api/listings?size=500", "", nil).json()["size"] != float64(100) {
		t.Error("size is capped at 100")
	}

	// search + LIKE escaping
	r = e.do("GET", "/api/listings/search?title=gaming&minPrice=50&maxPrice=100", "", nil)
	if r.json()["totalElements"] != float64(1) {
		t.Errorf("search: %s", r.body)
	}
	if e.do("GET", "/api/listings/search?title=%25", "", nil).json()["totalElements"] != float64(0) {
		t.Error("% must be matched literally")
	}
	if e.do("GET", "/api/listings/search/text?query=fine", "", nil).json()["totalElements"] != float64(1) {
		t.Error("text search over description")
	}
	e.want(e.do("GET", "/api/listings/search?minPrice=abc", "", nil), 400, "bad minPrice")
	if n := len(e.do("GET", "/api/listings/featured", "", nil).list()); n != 1 {
		t.Errorf("featured: %d", n)
	}
	if e.do("GET", "/api/listings/category/electronics", "", nil).json()["totalElements"] != float64(1) {
		t.Error("category")
	}
	if e.do("GET", "/api/listings/seller/"+sellerID, "", nil).json()["totalElements"] != float64(1) {
		t.Error("seller listings")
	}

	// ownership
	upd := map[string]any{"title": "Gaming Laptop v2", "price": 70, "category": "electronics", "condition": "GOOD", "location": "Campus"}
	r = e.do("PUT", "/api/listings/"+id, buyer, upd)
	e.want(r, 400, "update by non-owner")
	if r.text() != "Not authorized to update this listing" {
		t.Errorf("body %q", r.text())
	}
	e.want(e.do("PUT", "/api/listings/"+id, "", upd), 401, "update anon")
	r = e.do("PUT", "/api/listings/missing", seller, upd)
	if r.text() != "Listing not found" {
		t.Errorf("missing listing: %d %q", r.status, r.text())
	}
	e.want(e.do("PUT", "/api/listings/"+id, seller, upd), 200, "update by owner")
	e.want(e.do("PUT", "/api/listings/"+id+"/sold", buyer, nil), 400, "sold by non-owner")
	r = e.do("PUT", "/api/listings/"+id+"/sold", seller, nil)
	e.want(r, 200, "mark sold")
	if r.json()["status"] != "SOLD" {
		t.Errorf("status: %s", r.body)
	}
	if e.do("GET", "/api/listings", "", nil).json()["totalElements"] != float64(0) {
		t.Error("sold listing must leave the active list")
	}
	if e.do("GET", "/api/listings?includeSold=true", "", nil).json()["totalElements"] != float64(1) {
		t.Error("includeSold shows sold listings")
	}
	e.want(e.do("PUT", "/api/listings/"+id+"/active", seller, nil), 200, "mark active")
	e.want(e.do("DELETE", "/api/listings/"+id, buyer, nil), 400, "delete by non-owner")
	e.want(e.do("DELETE", "/api/listings/"+id, seller, nil), 200, "delete by owner")
	if e.do("GET", "/api/listings/seller/"+sellerID, "", nil).json()["totalElements"] != float64(0) {
		t.Error("deleted listings are hidden from the seller list")
	}
	e.want(e.do("GET", "/api/listings/"+id, "", nil), 404, "removed listing is hidden from the public")
	e.want(e.do("GET", "/api/listings/"+id, buyer, nil), 404, "removed listing is hidden from other users")
	e.want(e.do("POST", "/api/listings/"+id+"/view", "", nil), 404, "no views on a removed listing")
	if e.do("GET", "/api/listings/"+id, seller, nil).json()["status"] != "DELETED" {
		t.Error("the owner can still see their removed listing")
	}

	// hidden once the seller is suspended
	l2 := e.newListing(seller, "Desk Lamp", 12)
	_, admin := e.makeAdmin()
	e.want(e.do("PUT", "/api/admin/users/"+sellerID+"/suspend", admin, map[string]any{"suspended": true}), 200, "suspend")
	if e.do("GET", "/api/listings", "", nil).json()["totalElements"] != float64(0) {
		t.Error("suspended seller's listings must be hidden")
	}
	e.want(e.do("GET", "/api/listings/"+l2["id"].(string), "", nil), 404, "suspended seller's listing by id")
	if e.do("GET", "/api/listings/seller/"+sellerID, "", nil).json()["totalElements"] != float64(0) {
		t.Error("suspended seller's items must be hidden from the public seller list")
	}
	if e.do("GET", "/api/listings/seller/"+sellerID, seller, nil).json()["totalElements"] != float64(1) {
		t.Error("the owner still sees their own items")
	}
	e.want(e.do("GET", "/api/listings/"+l2["id"].(string), admin, nil), 200, "admin sees it")
	r = e.do("POST", "/api/listings", seller, map[string]any{"title": "t", "price": 1, "category": "c", "condition": "GOOD", "location": "l"})
	e.want(r, 400, "suspended create")
	if !strings.Contains(r.text(), "suspended") {
		t.Errorf("message must mention 'suspended' (the UI matches on it): %q", r.text())
	}
	e.want(e.do("PUT", "/api/admin/users/"+sellerID+"/suspend", admin, map[string]any{"suspended": false}), 200, "unsuspend")
	_ = l2
	// admin delete users = soft delete; deleted users cannot log in
	r = e.do("DELETE", "/api/admin/users/"+sellerID, admin, nil)
	e.want(r, 200, "admin delete user")
	r = e.do("POST", "/api/users/login", "", map[string]any{"email": "sally@sjsu.edu", "password": "password123"})
	e.want(r, 401, "deleted login")
	if !strings.Contains(r.text(), "deleted") {
		t.Errorf("message must mention 'deleted': %q", r.text())
	}
}

func TestViews(t *testing.T) {
	e := setup(t)
	_, seller := e.signup("vera")
	_, viewer := e.signup("vic")
	id := e.newListing(seller, "Chair", 10)["id"].(string)
	count := func() float64 {
		return e.do("GET", "/api/listings/"+id, "", nil).json()["viewCount"].(float64)
	}
	e.do("POST", "/api/listings/"+id+"/view", "", nil, "X-Forwarded-For", "9.9.9.9")
	e.do("POST", "/api/listings/"+id+"/view", "", nil, "X-Forwarded-For", "9.9.9.9") // same IP: not counted again
	if count() != 1 {
		t.Fatalf("anonymous unique view: %v", count())
	}
	e.do("POST", "/api/listings/"+id+"/view", "", nil, "X-Forwarded-For", "8.8.8.8")
	if count() != 2 {
		t.Fatalf("second IP: %v", count())
	}
	e.do("POST", "/api/listings/"+id+"/view", viewer, nil)
	e.do("POST", "/api/listings/"+id+"/view", viewer, nil)
	if count() != 3 {
		t.Fatalf("signed-in view counted once: %v", count())
	}
	// concurrent first views from different IPs must all be counted (atomic increment)
	done := make(chan struct{})
	for i := 0; i < 20; i++ {
		go func(i int) {
			e.do("POST", "/api/listings/"+id+"/view", "", nil, "X-Forwarded-For", fmt.Sprintf("10.0.0.%d", i))
			done <- struct{}{}
		}(i)
	}
	for i := 0; i < 20; i++ {
		<-done
	}
	if count() != 23 {
		t.Fatalf("concurrent views lost updates: %v", count())
	}
	e.want(e.do("POST", "/api/listings/nope/view", "", nil), 404, "view of missing listing")
}

func multipartBody(t *testing.T, fields map[string]string, files map[string][]byte) (*bytes.Buffer, string) {
	t.Helper()
	var buf bytes.Buffer
	w := multipart.NewWriter(&buf)
	for k, v := range fields {
		_ = w.WriteField(k, v)
	}
	i := 0
	for name, data := range files {
		h := textproto.MIMEHeader{}
		h.Set("Content-Disposition", fmt.Sprintf(`form-data; name="files"; filename="%s"`, name))
		h.Set("Content-Type", "application/octet-stream")
		part, _ := w.CreatePart(h)
		_, _ = part.Write(data)
		i++
	}
	_ = w.Close()
	return &buf, w.FormDataContentType()
}

// A 1x1 PNG.
var pngBytes = []byte{0x89, 'P', 'N', 'G', 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 'I', 'H', 'D', 'R', 0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0, 0x1f, 0x15, 0xc4, 0x89,
	0, 0, 0, 0x0d, 'I', 'D', 'A', 'T', 0x78, 0x9c, 0x63, 0xf8, 0xff, 0xff, 0x3f, 0, 5, 0xfe, 2, 0xfe, 0xa7, 0x35, 0x81, 0x84, 0, 0, 0, 0, 'I', 'E', 'N', 'D', 0xae, 0x42, 0x60, 0x82}

func TestImageUploadAndServing(t *testing.T) {
	e := setup(t)
	_, seller := e.signup("ivy")
	fields := map[string]string{"title": "Photo Book", "description": "d", "price": "25", "category": "textbooks", "condition": "NEW", "location": "Library"}

	post := func(tok string, files map[string][]byte, f map[string]string) resp {
		body, ct := multipartBody(t, f, files)
		req, _ := http.NewRequest("POST", e.srv.URL+"/api/listings/with-images", body)
		req.Header.Set("Content-Type", ct)
		if tok != "" {
			req.Header.Set("Authorization", "Bearer "+tok)
		}
		res, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		b, _ := io.ReadAll(res.Body)
		return resp{res.StatusCode, res.Header, b}
	}
	e.want(post("", map[string][]byte{"a.png": pngBytes}, fields), 400, "anon upload")
	r := post(seller, map[string][]byte{"evil.png": []byte("<?php echo 1; ?>")}, fields)
	e.want(r, 400, "non-image content is rejected even with an image extension")
	r = post(seller, map[string][]byte{"../../x.svg": []byte("<svg onload=alert(1)/>")}, fields)
	e.want(r, 400, "svg rejected")
	big := append(append([]byte{}, pngBytes...), bytes.Repeat([]byte{0}, 1100000)...)
	e.want(post(seller, map[string][]byte{"big.png": big}, fields), 400, "file over MAX_FILE_SIZE")

	r = post(seller, map[string][]byte{"my photo.PNG": pngBytes}, fields)
	e.want(r, 200, "upload")
	urls := r.json()["imageUrls"].([]any)
	if len(urls) != 1 || !strings.HasPrefix(urls[0].(string), "/uploads/") || !strings.HasSuffix(urls[0].(string), ".png") {
		t.Fatalf("imageUrls: %v", urls)
	}
	name := strings.TrimPrefix(urls[0].(string), "/uploads/")
	img := e.do("GET", "/api/listings/images/"+name, "", nil)
	e.want(img, 200, "serve image")
	if img.h.Get("Content-Type") != "image/png" || !bytes.Equal(img.body, pngBytes) {
		t.Errorf("served type %q len %d", img.h.Get("Content-Type"), len(img.body))
	}
	if !strings.Contains(img.h.Get("Cache-Control"), "max-age") {
		t.Errorf("images should be cacheable: %q", img.h.Get("Cache-Control"))
	}
	if img.h.Get("X-Content-Type-Options") != "nosniff" {
		t.Error("nosniff missing")
	}
	// the listing lists the image; chatbot-style first image
	if got := e.do("GET", "/api/listings/"+r.json()["id"].(string), "", nil).json()["imageUrls"].([]any); len(got) != 1 {
		t.Errorf("listing imageUrls: %v", got)
	}

	// path traversal and odd names
	for _, p := range []string{"..%2f..%2fetc%2fpasswd", "%2e%2e%2f%2e%2e%2fetc%2fpasswd", "..%5c..%5cwindows", ".hidden.png", "nope.png", "x.txt"} {
		r := e.do("GET", "/api/listings/images/"+p, "", nil)
		if r.status != 400 && r.status != 404 {
			t.Errorf("%s -> %d (want 400/404)", p, r.status)
		}
		if bytes.Contains(r.body, []byte("root:")) {
			t.Errorf("%s leaked a file", p)
		}
	}
	// a file that exists in the upload dir but is not an image type is never served
	_ = os.WriteFile(e.cfg.UploadDir+"/secret.txt", []byte("secret"), 0o644)
	e.want(e.do("GET", "/api/listings/images/secret.txt", "", nil), 404, "non-image file")
}

func TestMessages(t *testing.T) {
	e := setup(t)
	aID, a := e.signup("ann")
	bID, b := e.signup("ben")
	_, c := e.signup("cat")
	listing := e.newListing(a, "Bike", 100)["id"].(string)

	e.want(e.do("POST", "/api/messages", "", map[string]any{"receiverId": bID, "content": "hi"}), 401, "anon send")
	e.want(e.do("POST", "/api/messages", b, map[string]any{"receiverId": aID, "senderId": aID, "content": "spoof"}), 403, "sender spoof")
	e.want(e.do("POST", "/api/messages", b, map[string]any{"receiverId": aID}), 400, "no content")
	e.want(e.do("POST", "/api/messages", b, map[string]any{"receiverId": "nobody", "content": "x"}), 400, "no receiver")
	r := e.do("POST", "/api/messages", b, map[string]any{"receiverId": aID, "content": "Is the bike available?", "listingId": listing})
	e.want(r, 200, "send")
	m := r.json()
	if m["sender"].(map[string]any)["id"] != bID || m["receiver"].(map[string]any)["id"] != aID || m["listingId"] != listing || m["isRead"] != false {
		t.Errorf("message: %s", r.body)
	}
	msgID := m["id"].(string)
	// the other person's email address is not handed out through messages
	if m["receiver"].(map[string]any)["email"] != nil {
		t.Errorf("receiver email leaked to the sender: %s", r.body)
	}
	if m["sender"].(map[string]any)["email"] != "ben@sjsu.edu" {
		t.Errorf("a user sees their own email: %s", r.body)
	}
	e.want(e.do("POST", "/api/messages", a, map[string]any{"receiverId": bID, "content": "Yes!"}), 200, "reply")

	// conversations for ann: one entry, unread = 1
	r = e.do("GET", "/api/messages/conversations?userId="+aID, a, nil)
	e.want(r, 200, "conversations")
	convs := r.list()
	if len(convs) != 1 {
		t.Fatalf("conversations: %s", r.body)
	}
	cv := convs[0].(map[string]any)
	if cv["otherUserId"] != bID || cv["unread"] != float64(1) || cv["name"] != "Ben Test" || cv["avatar"] != "B" || cv["lastMessage"] != "Yes!" ||
		cv["id"] != "conv-"+bID+"-"+aID {
		t.Errorf("conversation entry: %v", cv)
	}
	if cv["listingTitle"] != "General Chat" || cv["listingId"] != nil { // last message had no listing
		t.Errorf("listing fields: %v", cv)
	}
	// other people cannot read it
	e.want(e.do("GET", "/api/messages/conversations?userId="+aID, "", nil), 401, "anon conversations")
	e.want(e.do("GET", "/api/messages/conversations?userId="+aID, c, nil), 403, "other user's conversations")
	e.want(e.do("GET", "/api/messages/user/"+bID+"?currentUserId="+aID, c, nil), 403, "other user's thread")
	r = e.do("GET", "/api/messages/conversation/"+cv["id"].(string), c, nil)
	e.want(r, 400, "conversation id that does not include the caller")

	// thread by conversation id (ids here are UUIDs with dashes) and by user
	r = e.do("GET", "/api/messages/conversation/"+cv["id"].(string), a, nil)
	e.want(r, 200, "thread by conversation id")
	if l := r.list(); len(l) != 2 || l[0].(map[string]any)["content"] != "Is the bike available?" {
		t.Errorf("thread order: %s", r.body)
	}
	if th := e.do("GET", "/api/messages/user/"+bID+"?currentUserId="+aID, a, nil).list(); len(th) != 2 {
		t.Error("thread by user")
	} else if th[0].(map[string]any)["sender"].(map[string]any)["email"] != nil {
		t.Errorf("thread leaks the other user's email: %v", th[0])
	}
	// ben cannot mark ann's incoming message... he marks his own
	e.do("PUT", "/api/messages/"+msgID+"/read", b, nil) // ben is the sender, not receiver: no effect
	if e.do("GET", "/api/messages/conversations", a, nil).list()[0].(map[string]any)["unread"] != float64(1) {
		t.Error("sender must not be able to mark as read")
	}
	e.want(e.do("PUT", "/api/messages/conversation/"+cv["id"].(string)+"/read", a, nil), 200, "mark conversation read")
	if e.do("GET", "/api/messages/conversations", a, nil).list()[0].(map[string]any)["unread"] != float64(0) {
		t.Error("unread should be 0 after marking read")
	}
	// ann's own outgoing message to ben stays unread for ben (old code flipped both directions)
	bConv := e.do("GET", "/api/messages/conversations", b, nil).list()[0].(map[string]any)
	if bConv["unread"] != float64(1) {
		t.Errorf("ben's unread must be untouched: %v", bConv)
	}
}

func TestConversationIDsWithNonUUIDUsers(t *testing.T) {
	e := setup(t)
	ctx := context.Background()
	// seed users with the short ids found in the original seed data
	for _, u := range []string{"user-001", "user-002"} {
		hash, _ := auth.HashPassword("password123")
		_, err := e.pool.Exec(ctx, `INSERT INTO users (id, username, email, password, full_name) VALUES ($1::text,$1::text,$1::text||'@x.edu',$2,$1::text)`, u, hash)
		if err != nil {
			t.Fatal(err)
		}
	}
	login := func(u string) string {
		r := e.do("POST", "/api/users/login", "", map[string]any{"email": u + "@x.edu", "password": "password123"})
		e.want(r, 200, "login "+u)
		return r.json()["token"].(string)
	}
	t1, t2 := login("user-001"), login("user-002")
	e.want(e.do("POST", "/api/messages", t2, map[string]any{"receiverId": "user-001", "content": "hello"}), 200, "send")
	// the Java parser returned [] here
	r := e.do("GET", "/api/messages/conversation/conv-user-002-user-001", t1, nil)
	e.want(r, 200, "thread")
	if len(r.list()) != 1 {
		t.Errorf("non-UUID conversation id must work: %s", r.body)
	}
	r = e.do("GET", "/api/messages/conversation/conv-user-001-user-002", t1, nil)
	if len(r.list()) != 1 {
		t.Errorf("either order works: %s", r.body)
	}
}

func TestReportsAndModeration(t *testing.T) {
	e := setup(t)
	sellerID, seller := e.signup("sid")
	reporterID, reporter := e.signup("rita")
	_, admin := e.makeAdmin()
	lid := e.newListing(seller, "Fake Watch", 500)["id"].(string)

	body := map[string]any{"reason": "FRAUD", "notes": "looks counterfeit"}
	e.want(e.do("POST", "/api/reports/"+lid, "", body), 401, "anon report")
	e.want(e.do("POST", "/api/reports/"+lid, reporter, map[string]any{"notes": "x"}), 400, "no reason")
	r := e.do("POST", "/api/reports/"+lid, reporter, map[string]any{"reason": "BOGUS"})
	e.want(r, 400, "bad reason")
	e.want(e.do("POST", "/api/reports/missing", reporter, body), 400, "missing listing")
	e.want(e.do("POST", "/api/reports/"+lid, reporter, map[string]any{"reason": "FRAUD", "userId": sellerID}), 403, "report as someone else")
	for _, bad := range []string{"javascript:alert(1)", "data:text/html,x", "ftp://x.example/a", "not a url", "//evil.example"} {
		e.want(e.do("POST", "/api/reports/"+lid, reporter, map[string]any{"reason": "FRAUD", "evidenceUrl": bad}), 400, "evidence "+bad)
	}
	r = e.do("POST", "/api/reports/"+lid, reporter, body)
	e.want(r, 200, "report")
	if r.text() != "Report submitted successfully." {
		t.Errorf("body %q", r.text())
	}
	e.want(e.do("POST", "/api/reports/"+lid, reporter, body), 400, "duplicate pending report")
	e.want(e.do("POST", "/api/reports/"+lid, seller, map[string]any{"reason": "spam"}), 200, "lowercase reason accepted")

	// own reports
	if n := len(e.do("GET", "/api/reports/user/"+reporterID, reporter, nil).list()); n != 1 {
		t.Errorf("own reports: %d", n)
	}
	e.want(e.do("GET", "/api/reports/user/"+reporterID, seller, nil), 403, "someone else's reports")

	// admin listing + filters
	all := e.do("GET", "/api/admin/reports", admin, nil).list()
	if len(all) != 2 {
		t.Fatalf("reports: %v", all)
	}
	rep := all[1].(map[string]any) // ids DESC: [1] is the first (FRAUD) report
	if rep["status"] != "PENDING" || rep["entityType"] != "LISTING" || rep["reason"] != "FRAUD" || rep["resolvedBy"] != nil {
		t.Errorf("report: %v", rep)
	}
	repID := int(rep["id"].(float64))
	if len(e.do("GET", "/api/admin/reports?status=pending", admin, nil).list()) != 2 {
		t.Error("status filter is case-insensitive")
	}
	if len(e.do("GET", "/api/admin/reports?reason=inappropriate-content", admin, nil).list()) != 0 {
		t.Error("reason filter")
	}
	e.want(e.do("GET", "/api/admin/reports?reason=nonsense", admin, nil), 400, "bad reason filter")
	if len(e.do("GET", "/api/admin/reports?listingId="+lid, admin, nil).list()) != 2 {
		t.Error("listing filter")
	}

	// dismiss the second report, then moderate the first
	other := int(all[0].(map[string]any)["id"].(float64))
	r = e.do("POST", fmt.Sprintf("/api/admin/reports/%d/dismiss", other), admin, nil)
	e.want(r, 200, "dismiss")
	if r.text() != "Report dismissed successfully." {
		t.Errorf("body %q", r.text())
	}
	if acts := e.do("GET", "/api/admin/moderation/actions", admin, nil).list(); len(acts) != 1 || acts[0].(map[string]any)["action"] != "DISMISS" {
		t.Errorf("dismiss must be written to the audit log: %v", acts)
	}
	e.want(e.do("POST", "/api/admin/reports/9999/resolve", admin, nil), 400, "unknown report")
	e.want(e.do("POST", fmt.Sprintf("/api/admin/reports/%d/resolve", repID), reporter, nil), 403, "non-admin resolve")

	act := func(a any, status int) resp {
		return e.do("POST", "/api/admin/moderation/action", admin, map[string]any{"reportId": a, "action": "REMOVE_POSTING", "notes": "removed"})
	}
	e.want(e.do("POST", "/api/admin/moderation/action", admin, map[string]any{"action": "DISMISS"}), 400, "missing reportId")
	e.want(e.do("POST", "/api/admin/moderation/action", admin, map[string]any{"reportId": 9999, "action": "DISMISS"}), 404, "unknown report")
	r = e.do("POST", "/api/admin/moderation/action", admin, map[string]any{"reportId": repID, "action": "EXPLODE"})
	e.want(r, 400, "invalid action")
	if r.text() != "Invalid action type: EXPLODE" {
		t.Errorf("body %q", r.text())
	}
	r = act(repID, 200)
	e.want(r, 200, "remove posting")
	if m := r.json(); m["action"] != "REMOVE_POSTING" || m["listingId"] != lid || m["notes"] != "removed" {
		t.Errorf("action: %s", r.body)
	}
	e.want(e.do("GET", "/api/listings/"+lid, "", nil), 404, "removed listing is not public")
	if e.do("GET", "/api/listings/"+lid, admin, nil).json()["status"] != "DELETED" {
		t.Error("listing should be deleted (admins can still see it)")
	}
	// a seller cannot undo a moderator's removal
	e.want(e.do("PUT", "/api/listings/"+lid+"/active", seller, nil), 400, "re-activate removed listing")
	e.want(e.do("PUT", "/api/listings/"+lid+"/sold", seller, nil), 400, "mark removed listing sold")
	if e.do("GET", "/api/listings/"+lid, admin, nil).json()["status"] != "DELETED" {
		t.Error("removed listing must stay removed")
	}
	rep2 := e.do("GET", "/api/admin/reports?status=resolved", admin, nil).list()
	if len(rep2) != 1 || rep2[0].(map[string]any)["resolvedBy"] == nil {
		t.Errorf("resolved report: %v", rep2)
	}
	// both parties received a message from the admin
	for _, tok := range []string{seller, reporter} {
		ms := e.do("GET", "/api/messages/conversations", tok, nil).list()
		if len(ms) != 1 || !strings.Contains(ms[0].(map[string]any)["lastMessage"].(string), "Fake Watch") {
			t.Errorf("notification missing: %v", ms)
		}
	}
	if n := len(e.do("GET", "/api/admin/moderation/actions", admin, nil).list()); n != 2 { // the dismiss and the removal
		t.Errorf("actions logged: %d", n)
	}

	// the UI's other buttons now work
	lid2 := e.newListing(seller, "Another", 5)["id"].(string)
	e.do("POST", "/api/reports/"+lid2, reporter, map[string]any{"reason": "OTHER"})
	var rid2 int
	for _, x := range e.do("GET", "/api/admin/reports?status=PENDING", admin, nil).list() {
		rid2 = int(x.(map[string]any)["id"].(float64))
	}
	for _, a := range []string{"ESCALATE", "WARN", "CLOSE"} {
		e.want(e.do("POST", "/api/admin/moderation/action", admin, map[string]any{"reportId": rid2, "action": a}), 200, a)
	}
	e.want(e.do("POST", "/api/admin/moderation/action", admin, map[string]any{"reportId": rid2, "action": "SUSPEND"}), 200, "SUSPEND")
	if e.do("GET", "/api/users/"+sellerID, admin, nil).json()["suspended"] != true {
		t.Error("SUSPEND should suspend the seller")
	}
	// the audit entry names the listing that was really acted on, even when the
	// request overrides the report's own listing
	_, auditSeller := e.signup("audi")
	lidA := e.newListing(auditSeller, "Audit A", 5)["id"].(string)
	lidB := e.newListing(auditSeller, "Audit B", 5)["id"].(string)
	e.want(e.do("POST", "/api/reports/"+lidA, reporter, map[string]any{"reason": "OTHER"}), 200, "report A")
	var ridA int
	for _, x := range e.do("GET", "/api/admin/reports?listingId="+lidA, admin, nil).list() {
		ridA = int(x.(map[string]any)["id"].(float64))
	}
	r = e.do("POST", "/api/admin/moderation/action", admin, map[string]any{"reportId": ridA, "action": "REMOVE_POSTING", "listingId": lidB})
	e.want(r, 200, "override listing")
	if r.json()["listingId"] != lidB {
		t.Errorf("audit must record the listing actually removed: %s", r.body)
	}
	// the admin-delete aliases
	lid3 := e.newListing(reporter, "Third", 5)["id"].(string)
	e.want(e.do("DELETE", "/api/admin/listings/"+lid3, reporter, nil), 403, "non-admin delete")
	e.want(e.do("DELETE", "/api/admin/listings/"+lid3, admin, nil), 200, "admin delete")
	lid4 := e.newListing(reporter, "Fourth", 5)["id"].(string)
	e.want(e.do("DELETE", "/api/admin/reports/listings/"+lid4, admin, nil), 200, "original admin delete route")
}

func TestSettings(t *testing.T) {
	e := setup(t)
	_, admin := e.makeAdmin()
	if len(e.do("GET", "/api/admin/settings", admin, nil).list()) != 0 {
		t.Error("starts empty")
	}
	e.want(e.do("GET", "/api/admin/settings/site.title", admin, nil), 404, "missing key")
	r := e.do("PUT", "/api/admin/settings/site.title", admin, map[string]any{"value": "Campus Market"})
	e.want(r, 200, "PUT (this was a 500 in the Java app)")
	if r.json()["key"] != "site.title" {
		t.Errorf("body: %s", r.body)
	}
	if string(e.do("GET", "/api/admin/settings/site.title", admin, nil).body) != `"Campus Market"` {
		t.Error("GET value")
	}
	e.want(e.do("PUT", "/api/admin/settings/site.title", admin, map[string]any{"value": "  "}), 400, "blank title")
	r = e.do("PUT", "/api/admin/settings/auth.allowedDomains", admin, map[string]any{"value": []string{"sjsu.edu", "bad_domain"}})
	e.want(r, 400, "bad domain")
	if m := r.json(); m["message"] != "Failed to save settings. Please verify the form values." || len(m["errors"].([]any)) != 1 {
		t.Errorf("error body: %s", r.body)
	}
	r = e.do("PATCH", "/api/admin/settings/batch", admin, map[string]any{"items": []any{
		map[string]any{"key": "site.title", "value": "New Title"},
		map[string]any{"key": "auth.allowedDomains", "value": []string{"sjsu.edu"}},
		map[string]any{"key": "site.maintenance", "value": map[string]any{"enabled": true, "message": "brb"}},
		map[string]any{"key": "custom.n", "value": 42},
	}})
	e.want(r, 200, "batch (this was a 500 in the Java app)")
	list := e.do("GET", "/api/admin/settings", admin, nil).list()
	if len(list) != 4 {
		t.Fatalf("settings: %v", list)
	}
	r = e.do("PATCH", "/api/admin/settings/batch", admin, map[string]any{"items": []any{
		map[string]any{"key": "site.maintenance", "value": map[string]any{"enabled": "yes"}},
		map[string]any{"value": 1},
		map[string]any{"key": "x", "value": nil},
		"nope",
	}})
	e.want(r, 400, "batch validation")
	if len(r.json()["errors"].([]any)) != 4 {
		t.Errorf("errors: %s", r.body)
	}
	e.want(e.do("PATCH", "/api/admin/settings/batch", admin, map[string]any{"items": "x"}), 400, "items not array")
	// audit trail: CREATE then UPDATE for site.title
	au := e.do("GET", "/api/admin/settings/audit?key=site.title", admin, nil).list()
	if len(au) != 2 {
		t.Fatalf("audit: %v", au)
	}
	if au[0].(map[string]any)["operation"] != "UPDATE" || au[1].(map[string]any)["operation"] != "CREATE" {
		t.Errorf("audit ops: %v", au)
	}
	if au[0].(map[string]any)["oldValue"] != "Campus Market" || au[0].(map[string]any)["newValue"] != "New Title" {
		t.Errorf("audit values: %v", au[0])
	}
}

func TestStats(t *testing.T) {
	e := setup(t)
	_, user := e.signup("stan")
	_, admin := e.makeAdmin()
	e.newListing(user, "Thing", 1)
	r := e.do("GET", "/api/admin/stats", admin, nil)
	e.want(r, 200, "stats")
	m := r.json()
	if m["totalUsers"] != float64(2) || m["activeListings"] != float64(1) || m["messagesToday"] != float64(0) || m["systemStatus"] != "Healthy" {
		t.Errorf("stats: %s", r.body)
	}
	e.want(e.do("GET", "/api/admin/stats/dashboard/stats", admin, nil), 200, "alias")
	if e.do("GET", "/api/admin/stats/users/count", admin, nil).json()["totalUsers"] != float64(2) {
		t.Error("count")
	}

	// SSE: first frame arrives immediately, in the original wire format
	req, _ := http.NewRequest("GET", e.srv.URL+"/api/admin/dashboard/stats/stream", nil)
	req.Header.Set("Authorization", "Bearer "+admin)
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	res, err := http.DefaultClient.Do(req.WithContext(ctx))
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	if res.StatusCode != 200 || res.Header.Get("Content-Type") != "text/event-stream" {
		t.Fatalf("sse: %d %s", res.StatusCode, res.Header.Get("Content-Type"))
	}
	buf := make([]byte, 512)
	n, _ := res.Body.Read(buf)
	if !strings.HasPrefix(string(buf[:n]), "event:stats\ndata:{") || !strings.HasSuffix(string(buf[:n]), "\n\n") {
		t.Errorf("sse frame: %q", buf[:n])
	}
	// a change pushes a new frame without waiting for the 15 s tick
	go func() {
		time.Sleep(200 * time.Millisecond)
		e.signup("newcomer")
	}()
	got := ""
	for !strings.Contains(got, `"totalUsers":3`) {
		n, err = res.Body.Read(buf)
		if err != nil {
			t.Fatalf("expected pushed update with 3 users, got %q (%v)", got, err)
		}
		got = string(buf[:n])
	}
	e.want(e.do("GET", "/api/admin/stats/dashboard/stats/stream", "", nil), 401, "anon stream")
}

func TestChatbot(t *testing.T) {
	e := setup(t)
	uid, tok := e.signup("chad")
	const (
		sid1 = "11111111-1111-4111-8111-111111111111"
		sid2 = "22222222-2222-4222-8222-222222222222"
		sid3 = "33333333-3333-4333-8333-333333333333"
	)
	e.newListing(tok, "MacBook Pro Laptop", 800)
	r := e.do("POST", "/api/listings", tok, map[string]any{"title": "CMPE 202 Textbook", "description": "Software systems engineering", "price": 30, "category": "textbooks", "condition": "NEW", "location": "x"})
	e.want(r, 200, "create textbook")

	q := func(body map[string]any) map[string]any {
		r := e.do("POST", "/api/chatbot/query", "", body)
		e.want(r, 200, "query")
		return r.json()
	}
	m := q(map[string]any{"message": "hello", "sessionId": sid1, "userId": uid})
	if !strings.HasPrefix(m["message"].(string), "Hello!") || m["conversationState"] != "GREETING" || m["sessionId"] != sid1 {
		t.Errorf("greeting: %v", m)
	}
	if m["results"] != nil {
		t.Error("results must be null for non-search")
	}
	m = q(map[string]any{"message": "laptop under $1000", "sessionId": sid1, "userId": uid})
	res := m["results"].([]any)
	if len(res) != 1 || res[0].(map[string]any)["title"] != "MacBook Pro Laptop" || m["conversationState"] != "PRESENTING_RESULTS" {
		t.Fatalf("search: %v", m)
	}
	first := res[0].(map[string]any)
	if first["price"] != float64(800) || first["seller"].(map[string]any)["username"] != "chad" {
		t.Errorf("result: %v", first)
	}
	md := m["searchMetadata"].(map[string]any)
	if md["maxPrice"] != float64(1000) || md["totalResults"] != float64(1) {
		t.Errorf("metadata: %v", md)
	}
	// anonymous searches are asked to log in
	m = q(map[string]any{"message": "laptop", "sessionId": sid2})
	if !strings.Contains(m["message"].(string), "please log in") || m["results"] != nil {
		t.Errorf("anon search: %v", m)
	}
	// price filter that excludes everything falls back to a broader search
	m = q(map[string]any{"message": "laptop under $10", "sessionId": sid3, "userId": uid})
	if len(m["results"].([]any)) != 1 {
		t.Errorf("broadened search: %v", m)
	}
	m = q(map[string]any{"message": "c++ (", "sessionId": sid3, "userId": uid}) // regex metacharacters must not blow up
	if m["message"] == nil {
		t.Errorf("metachar query: %v", m)
	}
	// chatbot messages are stored with uppercase roles; history API shows lowercase
	h := e.do("GET", "/api/chatbot/conversations/"+sid1+"", "", nil).json()
	if h["messageCount"] != float64(4) {
		t.Fatalf("history: %v", h)
	}
	msgs := h["messages"].([]any)
	if msgs[0].(map[string]any)["role"] != "user" || msgs[1].(map[string]any)["role"] != "assistant" {
		t.Errorf("roles: %v", msgs[:2])
	}
	// conversations started by a signed-in user belong to that user
	_, other := e.signup("mallory")
	const ownSid = "44444444-4444-4444-8444-444444444444"
	r = e.do("POST", "/api/chatbot/query", tok, map[string]any{"message": "hello", "sessionId": ownSid})
	e.want(r, 200, "owner query")
	e.want(e.do("GET", "/api/chatbot/conversations/"+ownSid, tok, nil), 200, "owner reads own history")
	e.want(e.do("GET", "/api/chatbot/conversations/"+ownSid, "", nil), 403, "anonymous cannot read it")
	e.want(e.do("GET", "/api/chatbot/conversations/"+ownSid, other, nil), 403, "other user cannot read it")
	e.want(e.do("DELETE", "/api/chatbot/conversations/"+ownSid, other, nil), 403, "other user cannot delete it")
	e.want(e.do("POST", "/api/chatbot/query", other, map[string]any{"message": "hi", "sessionId": ownSid}), 403, "other user cannot write into it")
	e.want(e.do("DELETE", "/api/chatbot/conversations/"+ownSid, tok, nil), 204, "owner deletes it")
	// guessable session ids are refused
	r = e.do("POST", "/api/chatbot/query", "", map[string]any{"message": "hi", "sessionId": "s1"})
	e.want(r, 400, "non-UUID session id")
	// validation is a 400 now (was a 500)
	r = e.do("POST", "/api/chatbot/query", "", map[string]any{"message": "   "})
	e.want(r, 400, "blank message")
	if r.json()["error"] != "Validation failed" {
		t.Errorf("body: %s", r.body)
	}
	e.want(e.do("POST", "/api/chatbot/query", "", map[string]any{"message": strings.Repeat("a", 1001)}), 400, "too long")
	// session id is generated when omitted
	if q(map[string]any{"message": "hi"})["sessionId"] == "" {
		t.Error("session id")
	}
	// conversations
	nc := e.do("POST", "/api/chatbot/conversations/new", "", nil)
	e.want(nc, 200, "new conversation")
	sid := nc.json()["sessionId"].(string)
	if len(sid) != 36 {
		t.Errorf("sid %q", sid)
	}
	e.want(e.do("DELETE", "/api/chatbot/conversations/"+sid1+"", "", nil), 204, "delete")
	if e.do("GET", "/api/chatbot/conversations/"+sid1+"", "", nil).json()["messageCount"] != float64(0) {
		t.Error("deleted history")
	}
	// click analytics, with a real and a fake listing id
	lid := res[0].(map[string]any)["id"].(string)
	r = e.do("POST", "/api/chatbot/analytics/click", "", map[string]any{"listingId": lid, "sessionId": sid1})
	e.want(r, 200, "click")
	if r.json()["message"] != "Click tracked successfully" {
		t.Errorf("click: %s", r.body)
	}
	e.want(e.do("POST", "/api/chatbot/analytics/click", "", map[string]any{"listingId": "nope"}), 200, "unknown listing click")
	if sg := e.do("GET", "/api/chatbot/suggestions", "", nil).json(); len(sg["suggestions"].([]any)) != 5 || len(sg["categories"].([]any)) != 4 {
		t.Errorf("suggestions: %v", sg)
	}
	if st := e.do("GET", "/api/chatbot/ai-status", "", nil).json(); st["aiEnabled"] != false || st["provider"] != "Google Gemini" {
		t.Errorf("ai-status: %v", st)
	}
}

func TestSelfDeleteAndProfileUpdate(t *testing.T) {
	e := setup(t)
	id, tok := e.signup("dan")
	_, other := e.signup("eve")
	l := e.newListing(tok, "Thing", 3)["id"].(string)
	e.do("POST", "/api/listings/"+l+"/view", other, nil)

	// profile update does not need a password (it used to be a 400)
	r := e.do("PUT", "/api/users/"+id, tok, map[string]any{"fullName": "Daniel D", "bio": "hi", "email": "ignored@x.edu", "username": "ignored"})
	e.want(r, 200, "profile update")
	if r.json()["fullName"] != "Daniel D" || r.json()["username"] != "dan" || r.json()["email"] != "dan@sjsu.edu" {
		t.Errorf("update must change only profile fields: %s", r.body)
	}
	e.want(e.do("PUT", "/api/users/"+id, other, map[string]any{"fullName": "X"}), 403, "other user")
	e.want(e.do("PUT", "/api/users/"+id, "", map[string]any{"fullName": "X"}), 401, "anon")
	// self delete with listings + views used to fail with leaked SQL
	e.want(e.do("DELETE", "/api/users/"+id, other, nil), 403, "other user delete")
	e.want(e.do("DELETE", "/api/users/"+id, tok, nil), 200, "self delete")
	e.want(e.do("POST", "/api/users/login", "", map[string]any{"email": "dan@sjsu.edu", "password": "password123"}), 401, "login after delete")
	if r := e.do("POST", "/api/listings", tok, map[string]any{"title": "t", "price": 1, "category": "c", "condition": "GOOD", "location": "l"}); r.status != 400 || !strings.Contains(r.text(), "deleted") {
		t.Errorf("deleted user create: %d %s", r.status, r.text())
	}
	e.want(e.do("PUT", "/api/users/"+id, tok, map[string]any{"fullName": "Z"}), 403, "deleted user is locked out")
}

func TestRateLimitOnLogin(t *testing.T) {
	e := setup(t)
	var last int
	for i := 0; i < 40; i++ {
		last = e.do("POST", "/api/users/login", "", map[string]any{"email": "x@y.z", "password": "p"}).status
	}
	if last != 429 {
		t.Errorf("expected 429 after many attempts, got %d", last)
	}
}

func TestMigrationNamesCaseInsensitiveDuplicates(t *testing.T) {
	base := os.Getenv("TEST_DATABASE_URL")
	if base == "" {
		t.Skip("TEST_DATABASE_URL not set")
	}
	ctx := context.Background()
	admin, err := pgx.Connect(ctx, base)
	if err != nil {
		t.Fatal(err)
	}
	defer admin.Close(ctx)
	name := fmt.Sprintf("cm_test_%d", time.Now().UnixNano())
	if _, err := admin.Exec(ctx, "CREATE DATABASE "+name); err != nil {
		t.Fatal(err)
	}
	defer admin.Exec(ctx, "DROP DATABASE "+name+" WITH (FORCE)") //nolint:errcheck
	u, _ := url.Parse(base)
	u.Path = "/" + name
	pool, err := db.Connect(ctx, u.String())
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	// what the old Java app could have written: names that differ only by case
	if _, err := pool.Exec(ctx, `CREATE TABLE users (id varchar(36) PRIMARY KEY, username varchar(50), email varchar(100),
		password varchar(255), full_name varchar(100));
		INSERT INTO users VALUES ('1','Sam','a@x.edu','p','S'),('2','sam','b@x.edu','p','S')`); err != nil {
		t.Fatal(err)
	}
	err = db.Migrate(ctx, pool)
	if err == nil || !strings.Contains(err.Error(), "differ only by letter case") || !strings.Contains(err.Error(), "sam") {
		t.Fatalf("want a clear duplicate-name error, got %v", err)
	}
}
