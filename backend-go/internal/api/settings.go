package api

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"regexp"
	"strings"
	"time"

	"github.com/itsrenuka22/campusmarketplace/backend-go/internal/httpx"
	"github.com/jackc/pgx/v5"
)

var domainRe = regexp.MustCompile(`(?i)^[a-z0-9]+([.-][a-z0-9]+)*(\.[a-z]{2,})+$`)

// validateSetting applies the per-key rules. Values come from encoding/json
// into `any`, so arrays are []any, objects are map[string]any and numbers are
// float64.
func validateSetting(key string, v any, batch bool) []string {
	switch key {
	case "site.title":
		if s, ok := v.(string); !ok || strings.TrimSpace(s) == "" {
			return []string{"site.title must be a non-empty string"}
		}
	case "auth.allowedDomains":
		list, ok := v.([]any)
		if !ok {
			return []string{"auth.allowedDomains must be an array of domain strings"}
		}
		if batch && len(list) == 0 {
			return []string{"auth.allowedDomains must contain at least one domain"}
		}
		var errs []string
		for _, o := range list {
			if s, ok := o.(string); !ok || !domainRe.MatchString(s) {
				errs = append(errs, fmt.Sprintf("Invalid domain: %v", o))
			}
		}
		return errs
	case "site.maintenance":
		m, ok := v.(map[string]any)
		if !ok {
			return []string{"site.maintenance must be an object with enabled and message"}
		}
		if _, ok := m["enabled"].(bool); !ok {
			return []string{"site.maintenance.enabled must be a boolean"}
		}
		if msg, present := m["message"]; present && msg != nil {
			if _, ok := msg.(string); !ok {
				return []string{"site.maintenance.message must be a string"}
			}
		}
	}
	return nil
}

func settingsInvalid(w http.ResponseWriter, errs []string) {
	httpx.JSON(w, http.StatusBadRequest, map[string]any{
		"message": "Failed to save settings. Please verify the form values.",
		"errors":  errs,
	})
}

// GET /api/admin/settings
func (a *App) settingsAll(w http.ResponseWriter, r *http.Request) {
	if a.requireAdmin(w, r) == nil {
		return
	}
	rows, err := a.pool.Query(r.Context(), `SELECT key, value FROM settings ORDER BY key`)
	if err != nil {
		dbError(w, r, err)
		return
	}
	defer rows.Close()
	out := []map[string]any{}
	for rows.Next() {
		var k string
		var v []byte
		if err := rows.Scan(&k, &v); err != nil {
			dbError(w, r, err)
			return
		}
		out = append(out, map[string]any{"key": k, "value": rawOrNull(v)})
	}
	if rows.Err() != nil {
		dbError(w, r, rows.Err())
		return
	}
	httpx.JSON(w, http.StatusOK, out)
}

func rawOrNull(v []byte) json.RawMessage {
	if len(v) == 0 {
		return json.RawMessage("null")
	}
	return json.RawMessage(v)
}

// GET /api/admin/settings/{key}
func (a *App) settingsGet(w http.ResponseWriter, r *http.Request) {
	if a.requireAdmin(w, r) == nil {
		return
	}
	var v []byte
	err := a.pool.QueryRow(r.Context(), `SELECT value FROM settings WHERE key=$1`, r.PathValue("key")).Scan(&v)
	if errors.Is(err, pgx.ErrNoRows) {
		w.WriteHeader(http.StatusNotFound)
		return
	}
	if err != nil {
		dbError(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusOK, rawOrNull(v))
}

// upsertSetting writes the value and an audit row. It must run inside tx.
func upsertSetting(ctx context.Context, tx pgx.Tx, key string, value []byte, user string) error {
	var old []byte
	op := "CREATE"
	err := tx.QueryRow(ctx, `SELECT value FROM settings WHERE key=$1 FOR UPDATE`, key).Scan(&old)
	switch {
	case err == nil:
		op = "UPDATE"
	case errors.Is(err, pgx.ErrNoRows):
		old = nil
	default:
		return err
	}
	if _, err := tx.Exec(ctx, `INSERT INTO settings (key, value, updated_by, updated_at)
		VALUES ($1, $2::jsonb, $3, (now() at time zone 'utc'))
		ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, updated_by=EXCLUDED.updated_by, updated_at=EXCLUDED.updated_at`,
		key, string(value), user); err != nil {
		return err
	}
	var oldArg any
	if old != nil {
		oldArg = string(old)
	}
	_, err = tx.Exec(ctx, `INSERT INTO settings_audit (key_name, old_value, new_value, changed_by, changed_at, operation)
		VALUES ($1, $2::jsonb, $3::jsonb, $4, (now() at time zone 'utc'), $5)`, key, oldArg, string(value), user, op)
	return err
}

// PUT /api/admin/settings/{key}   body: {"value": ...}
func (a *App) settingsPut(w http.ResponseWriter, r *http.Request) {
	admin := a.requireAdmin(w, r)
	if admin == nil {
		return
	}
	var body struct {
		Value json.RawMessage `json:"value"`
	}
	if !httpx.DecodeJSON(w, r, &body) {
		return
	}
	key := r.PathValue("key")
	if len(body.Value) == 0 || string(body.Value) == "null" {
		settingsInvalid(w, []string{"value is required"})
		return
	}
	var v any
	if err := json.Unmarshal(body.Value, &v); err != nil {
		settingsInvalid(w, []string{"value is not valid JSON"})
		return
	}
	if errs := validateSetting(key, v, false); len(errs) > 0 {
		settingsInvalid(w, errs)
		return
	}
	if err := a.saveSettings(r.Context(), admin.ID, map[string]json.RawMessage{key: body.Value}); err != nil {
		httpx.Text(w, http.StatusInternalServerError, "Failed to save setting due to server error")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"key": key})
}

func (a *App) saveSettings(ctx context.Context, user string, items map[string]json.RawMessage) error {
	tx, err := a.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx) //nolint:errcheck
	for k, v := range items {
		if err := upsertSetting(ctx, tx, k, v, user); err != nil {
			return err
		}
	}
	return tx.Commit(ctx)
}

// PATCH /api/admin/settings/batch   body: {"items":[{"key":..,"value":..}]}
func (a *App) settingsBatch(w http.ResponseWriter, r *http.Request) {
	admin := a.requireAdmin(w, r)
	if admin == nil {
		return
	}
	var body struct {
		Items json.RawMessage `json:"items"`
	}
	if !httpx.DecodeJSON(w, r, &body) {
		return
	}
	var rawItems []json.RawMessage
	if len(body.Items) == 0 || json.Unmarshal(body.Items, &rawItems) != nil {
		httpx.JSON(w, http.StatusBadRequest, map[string]any{"message": "Invalid payload: items must be an array"})
		return
	}
	var errs []string
	items := map[string]json.RawMessage{}
	order := []string{}
	for i, raw := range rawItems {
		var it struct {
			Key   *string         `json:"key"`
			Value json.RawMessage `json:"value"`
		}
		if json.Unmarshal(raw, &it) != nil || (len(raw) > 0 && raw[0] != '{') {
			errs = append(errs, fmt.Sprintf("Item at index %d is not an object", i))
			continue
		}
		if it.Key == nil {
			errs = append(errs, fmt.Sprintf("Missing key at index %d", i))
			continue
		}
		if len(it.Value) == 0 || string(it.Value) == "null" {
			errs = append(errs, fmt.Sprintf("Null value for key '%s'", *it.Key))
			continue
		}
		var v any
		if err := json.Unmarshal(it.Value, &v); err != nil {
			errs = append(errs, fmt.Sprintf("Failed to serialize value for key '%s'", *it.Key))
			continue
		}
		if e := validateSetting(*it.Key, v, true); len(e) > 0 {
			errs = append(errs, e...)
			continue
		}
		if _, seen := items[*it.Key]; !seen {
			order = append(order, *it.Key)
		}
		items[*it.Key] = it.Value
	}
	if len(errs) > 0 {
		settingsInvalid(w, errs)
		return
	}
	if err := a.saveSettings(r.Context(), admin.ID, items); err != nil {
		httpx.JSON(w, http.StatusInternalServerError, map[string]any{"message": "Failed to save settings due to server error"})
		return
	}
	_ = order
	httpx.OK(w)
}

// GET /api/admin/settings/audit?key=
func (a *App) settingsAudit(w http.ResponseWriter, r *http.Request) {
	if a.requireAdmin(w, r) == nil {
		return
	}
	key := r.URL.Query().Get("key")
	if key == "" {
		httpx.SpringError(w, r, http.StatusBadRequest, "Required parameter 'key' is not present")
		return
	}
	rows, err := a.pool.Query(r.Context(), `SELECT id, key_name, old_value, new_value, changed_by, changed_at, operation
		FROM settings_audit WHERE key_name=$1 ORDER BY changed_at DESC, id DESC`, key)
	if err != nil {
		dbError(w, r, err)
		return
	}
	defer rows.Close()
	out := []map[string]any{}
	for rows.Next() {
		var id int64
		var k, op string
		var by *string
		var oldV, newV []byte
		var at *time.Time
		if err := rows.Scan(&id, &k, &oldV, &newV, &by, &at, &op); err != nil {
			dbError(w, r, err)
			return
		}
		out = append(out, map[string]any{
			"id": id, "key": k, "oldValue": rawOrNull(oldV), "newValue": rawOrNull(newV),
			"changedBy": by, "changedAt": httpx.TimePtr(at), "operation": op,
		})
	}
	if rows.Err() != nil {
		dbError(w, r, rows.Err())
		return
	}
	httpx.JSON(w, http.StatusOK, out)
}
