// Package config reads the same environment variables the Java backend used,
// so existing deployment files (docker-compose, Terraform user-data) keep working.
package config

import (
	"crypto/rand"
	"fmt"
	"log/slog"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"
)

type Config struct {
	Port        string
	DatabaseURL string // native postgres:// URL
	UploadDir   string

	CORSAllowedOrigins []string

	MaxFileSize    int64 // bytes, per file
	MaxRequestSize int64 // bytes, per multipart request

	GeminiAPIKey      string
	GeminiModel       string
	GeminiMaxTokens   int
	GeminiTemperature float64

	ChatbotMaxHistory int
	ChatbotMaxResults int

	// AuthSecret signs login tokens. Set AUTH_SECRET in production.
	AuthSecret []byte
	TokenTTL   time.Duration
}

func Load() (*Config, error) {
	c := &Config{
		Port:               env("SERVER_PORT", "8080"),
		UploadDir:          env("FILE_UPLOAD_DIR", "uploads"),
		CORSAllowedOrigins: splitCSV(env("CORS_ALLOWED_ORIGINS", "http://localhost:3000,http://localhost:5173,http://localhost:5174,http://localhost:5000")),
		MaxFileSize:        parseSize(env("MAX_FILE_SIZE", "10MB")),
		MaxRequestSize:     parseSize(env("MAX_REQUEST_SIZE", "10MB")),
		GeminiAPIKey:       strings.TrimSpace(os.Getenv("GEMINI_API_KEY")),
		GeminiModel:        env("GEMINI_MODEL", "gemini-2.0-flash"),
		GeminiMaxTokens:    envInt("GEMINI_MAX_TOKENS", 1024),
		GeminiTemperature:  envFloat("GEMINI_TEMPERATURE", 0.7),
		ChatbotMaxHistory:  envInt("CHATBOT_MAX_HISTORY_MESSAGES", 10),
		ChatbotMaxResults:  envInt("CHATBOT_MAX_RESULTS_PER_SEARCH", 5),
		TokenTTL:           time.Duration(envInt("AUTH_TOKEN_TTL_HOURS", 24*7)) * time.Hour,
	}

	dbURL, err := ResolveDatabaseURL(
		env("DATABASE_URL", "jdbc:postgresql://localhost:5432/campus_marketplace"),
		env("DATABASE_USERNAME", "postgres"),
		env("DATABASE_PASSWORD", "password"),
	)
	if err != nil {
		return nil, err
	}
	c.DatabaseURL = dbURL

	if s := os.Getenv("AUTH_SECRET"); s != "" {
		if len(s) < 16 {
			return nil, fmt.Errorf("AUTH_SECRET must be at least 16 characters")
		}
		c.AuthSecret = []byte(s)
	} else {
		// No secret configured: generate one for this process. Tokens stop working
		// after a restart (and across instances), so production should set AUTH_SECRET.
		b := make([]byte, 32)
		if _, err := rand.Read(b); err != nil {
			return nil, err
		}
		c.AuthSecret = b
		slog.Warn("AUTH_SECRET is not set; using a random per-process secret (logins will not survive a restart or work across instances)")
	}
	return c, nil
}

// ResolveDatabaseURL accepts the JDBC form used by the Java app
// (jdbc:postgresql://host:5432/db?x=y) or a native postgres:// URL and returns
// a native URL with credentials applied.
func ResolveDatabaseURL(raw, user, pass string) (string, error) {
	raw = strings.TrimSpace(raw)
	raw = strings.TrimPrefix(raw, "jdbc:")
	if strings.HasPrefix(raw, "postgresql://") {
		raw = "postgres://" + strings.TrimPrefix(raw, "postgresql://")
	}
	if !strings.HasPrefix(raw, "postgres://") {
		return "", fmt.Errorf("unsupported DATABASE_URL %q (expected jdbc:postgresql://... or postgres://...)", redact(raw))
	}
	u, err := url.Parse(raw)
	if err != nil {
		return "", fmt.Errorf("invalid DATABASE_URL: %w", err)
	}
	if u.User == nil || u.User.Username() == "" {
		if user != "" {
			u.User = url.UserPassword(user, pass)
		}
	}
	// JDBC-style ?user=..&password=.. query params
	q := u.Query()
	if qu := q.Get("user"); qu != "" {
		u.User = url.UserPassword(qu, q.Get("password"))
		q.Del("user")
		q.Del("password")
		u.RawQuery = q.Encode()
	}
	return u.String(), nil
}

func redact(s string) string {
	if i := strings.Index(s, "@"); i > 0 {
		return "..." + s[i:]
	}
	return s
}

func env(k, def string) string {
	if v, ok := os.LookupEnv(k); ok && v != "" {
		return v
	}
	return def
}

func envInt(k string, def int) int {
	if v := os.Getenv(k); v != "" {
		if n, err := strconv.Atoi(v); err == nil {
			return n
		}
	}
	return def
}

func envFloat(k string, def float64) float64 {
	if v := os.Getenv(k); v != "" {
		if n, err := strconv.ParseFloat(v, 64); err == nil {
			return n
		}
	}
	return def
}

func splitCSV(s string) []string {
	var out []string
	for _, p := range strings.Split(s, ",") {
		if p = strings.TrimSpace(p); p != "" {
			out = append(out, p)
		}
	}
	return out
}

// parseSize understands "10MB", "512KB", "1GB" or a plain byte count.
func parseSize(s string) int64 {
	s = strings.ToUpper(strings.TrimSpace(s))
	mult := int64(1)
	switch {
	case strings.HasSuffix(s, "GB"):
		mult, s = 1<<30, strings.TrimSuffix(s, "GB")
	case strings.HasSuffix(s, "MB"):
		mult, s = 1<<20, strings.TrimSuffix(s, "MB")
	case strings.HasSuffix(s, "KB"):
		mult, s = 1<<10, strings.TrimSuffix(s, "KB")
	case strings.HasSuffix(s, "B"):
		s = strings.TrimSuffix(s, "B")
	}
	n, err := strconv.ParseInt(strings.TrimSpace(s), 10, 64)
	if err != nil || n <= 0 {
		return 10 << 20
	}
	return n * mult
}
