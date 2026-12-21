# Campus Marketplace backend (Go)

Replacement for `backend-java/` (kept untouched as a reference). Same URLs, same JSON,
same environment variables, so the frontend, Docker setup and Terraform need no changes.

## Run

```bash
docker compose up --build        # db + backend + frontend
# or, locally:
cd backend-go
DATABASE_URL=jdbc:postgresql://localhost:5432/campus_marketplace \
DATABASE_USERNAME=postgres DATABASE_PASSWORD=password \
AUTH_SECRET=$(openssl rand -hex 32) go run ./cmd/server
```

The schema is created and upgraded automatically on start (`internal/db/migrations`).

## Environment variables

| Name | Default | Notes |
|---|---|---|
| `DATABASE_URL` | – | `jdbc:postgresql://host:5432/db` or `postgres://…` |
| `DATABASE_USERNAME` / `DATABASE_PASSWORD` | – | |
| `AUTH_SECRET` | random per start | **Set it in production**; signs login tokens |
| `AUTH_TOKEN_TTL_HOURS` | 168 | |
| `SERVER_PORT` | 8080 | |
| `FILE_UPLOAD_DIR` | `./uploads` | `/data/uploads` in the container |
| `CORS_ALLOWED_ORIGINS` | localhost dev ports | comma separated, `*` patterns allowed |
| `MAX_FILE_SIZE` / `MAX_REQUEST_SIZE` | 10MB | |
| `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_MAX_TOKENS`, `GEMINI_TEMPERATURE` | – | without a key the chatbot uses its built-in keyword search |
| `CHATBOT_MAX_HISTORY_MESSAGES`, `CHATBOT_MAX_RESULTS_PER_SEARCH` | | |
| `LOG_LEVEL` | INFO | |

## Tests

```bash
go vet ./... && go test -race ./...                       # integration tests skip without a DB
TEST_DATABASE_URL=postgres://postgres:pw@localhost:5432/postgres?sslmode=disable go test -race ./...
```

Each test creates and drops its own throwaway database.

## Intentional differences from the Java backend

Security
- Login tokens are signed (`AUTH_SECRET`); `token-<userId>` and the `X-User-ID` header no longer identify anyone.
- Admin is a stored role. Registering as `admin` / `admin@sjsu.edu` or sending `role: ADMIN` no longer works.
- Admin-only: user list, reports, moderation, settings, stats. Owner-only: edit/delete/sold/active listing, profile edit, own messages and reports.
- Seller email and private profile fields are shown only to the owner and admins.
- Uploads: only real JPEG/PNG/GIF/WebP (content checked), random file names, size limits, images served with the right type and caching.
- Login/register rate limit; Gemini key sent in a header, with timeout and fallback.

Bug fixes
- Settings saves no longer return 500.
- Mark-as-read only touches messages sent to you; conversation ids work for non-UUID user ids.
- Deleting your account is a soft delete (no foreign-key error); view counts are atomic; no N+1 image queries.
- Invalid page/size gives 400; size is capped at 100. Bad chatbot input gives 400 instead of 500.
- Chatbot session ids must be UUIDs; a conversation can only be read, deleted or continued by the user who owns it, and `/query` is rate limited (60/min per client).
- Removed listings, and listings of suspended or deleted sellers, return 404 except to the owner and admins.

Not implemented: the WebSocket/STOMP endpoint (it never worked; messaging uses REST polling) and `/ai/search-suggestions` (stays 404).
