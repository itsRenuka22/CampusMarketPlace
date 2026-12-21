// Package auth issues and verifies login tokens and resolves the caller.
//
// Tokens are "v1.<payload>.<signature>" where payload is base64url JSON
// {"sub": userId, "exp": unixSeconds} and signature is HMAC-SHA256 over
// "v1.<payload>". Unlike the old "token-<userId>" scheme they cannot be forged
// from a (public) user id and they expire.
package auth

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/crypto/bcrypt"
)

const (
	RoleAdmin = "ADMIN"
	RoleUser  = "USER"
)

type Principal struct {
	ID        string
	Role      string
	Suspended bool
	Deleted   bool
}

func (p *Principal) IsAdmin() bool { return p != nil && p.Role == RoleAdmin }

type ctxKey struct{}

// From returns the authenticated caller, or nil for anonymous requests.
func From(ctx context.Context) *Principal {
	p, _ := ctx.Value(ctxKey{}).(*Principal)
	return p
}

type Service struct {
	secret []byte
	ttl    time.Duration
	pool   *pgxpool.Pool
}

func New(secret []byte, ttl time.Duration, pool *pgxpool.Pool) *Service {
	return &Service{secret: secret, ttl: ttl, pool: pool}
}

func (s *Service) Issue(userID string) string {
	payload, _ := json.Marshal(map[string]any{"sub": userID, "exp": time.Now().Add(s.ttl).Unix()})
	body := "v1." + base64.RawURLEncoding.EncodeToString(payload)
	return body + "." + s.sign(body)
}

func (s *Service) sign(body string) string {
	m := hmac.New(sha256.New, s.secret)
	m.Write([]byte(body))
	return base64.RawURLEncoding.EncodeToString(m.Sum(nil))
}

// Verify returns the user id inside a valid, unexpired token.
func (s *Service) Verify(token string) (string, error) {
	parts := strings.Split(token, ".")
	if len(parts) != 3 || parts[0] != "v1" {
		return "", errors.New("malformed token")
	}
	body := parts[0] + "." + parts[1]
	if !hmac.Equal([]byte(s.sign(body)), []byte(parts[2])) {
		return "", errors.New("bad signature")
	}
	raw, err := base64.RawURLEncoding.DecodeString(parts[1])
	if err != nil {
		return "", err
	}
	var claims struct {
		Sub string `json:"sub"`
		Exp int64  `json:"exp"`
	}
	if err := json.Unmarshal(raw, &claims); err != nil || claims.Sub == "" {
		return "", errors.New("bad claims")
	}
	if time.Now().Unix() > claims.Exp {
		return "", errors.New("token expired")
	}
	return claims.Sub, nil
}

// Middleware attaches the caller (if the token is valid and the account still
// exists) to the request context. Deleted accounts are attached with
// Deleted=true so handlers can answer with the message the UI expects. It never rejects: public
// routes just see an anonymous caller, and handlers that need a login call
// Require / RequireAdmin.
func (s *Service) Middleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if h := r.Header.Get("Authorization"); strings.HasPrefix(h, "Bearer ") {
			if uid, err := s.Verify(strings.TrimSpace(strings.TrimPrefix(h, "Bearer "))); err == nil {
				if p := s.load(r.Context(), uid); p != nil {
					r = r.WithContext(context.WithValue(r.Context(), ctxKey{}, p))
				}
			}
		}
		next.ServeHTTP(w, r)
	})
}

func (s *Service) load(ctx context.Context, uid string) *Principal {
	var role string
	var suspended, deleted *bool
	err := s.pool.QueryRow(ctx, `SELECT role, suspended, deleted FROM users WHERE id = $1`, uid).Scan(&role, &suspended, &deleted)
	if errors.Is(err, pgx.ErrNoRows) || err != nil {
		return nil
	}
	return &Principal{ID: uid, Role: role, Suspended: suspended != nil && *suspended, Deleted: deleted != nil && *deleted}
}

// HashPassword / CheckPassword use bcrypt at Spring's default cost (10), so
// hashes created by the Java app keep working and vice versa.
func HashPassword(pw string) (string, error) {
	b, err := bcrypt.GenerateFromPassword([]byte(pw), 10)
	return string(b), err
}

func CheckPassword(hash, pw string) bool {
	return bcrypt.CompareHashAndPassword([]byte(hash), []byte(pw)) == nil
}

var dummyHash, _ = bcrypt.GenerateFromPassword([]byte("not-a-real-password"), 10)

// DummyCheck burns the same time as a real password check; used when the
// account does not exist so login timing does not reveal which emails are registered.
func DummyCheck(pw string) { _ = bcrypt.CompareHashAndPassword(dummyHash, []byte(pw)) }
