package httpx

import (
	"net/http/httptest"
	"testing"
)

func TestClientIP(t *testing.T) {
	cases := []struct {
		name, remote, xff, want string
	}{
		{"direct internet client cannot spoof", "203.0.113.9:5555", "1.2.3.4", "203.0.113.9"},
		{"behind a private proxy the last entry wins", "10.0.1.5:4444", "6.6.6.6, 198.51.100.7", "198.51.100.7"},
		{"loopback proxy", "127.0.0.1:1", "198.51.100.7", "198.51.100.7"},
		{"no header", "10.0.1.5:4444", "", "10.0.1.5"},
		{"ipv6 public peer", "[2001:db8::1]:80", "1.2.3.4", "2001:db8::1"},
	}
	for _, c := range cases {
		r := httptest.NewRequest("GET", "/", nil)
		r.RemoteAddr = c.remote
		if c.xff != "" {
			r.Header.Set("X-Forwarded-For", c.xff)
		}
		if got := ClientIP(r); got != c.want {
			t.Errorf("%s: got %q want %q", c.name, got, c.want)
		}
	}
}
