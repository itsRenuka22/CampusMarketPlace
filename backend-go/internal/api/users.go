package api

import (
	"errors"
	"net/http"
	"net/mail"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/itsrenuka22/campusmarketplace/backend-go/internal/auth"
	"github.com/itsrenuka22/campusmarketplace/backend-go/internal/httpx"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

// UserDTO mirrors the Java UserDto. Fields are never omitted (null is sent),
// and password is always null in responses.
type UserDTO struct {
	ID              string      `json:"id"`
	Username        string      `json:"username"`
	Email           *string     `json:"email"`
	FullName        string      `json:"fullName"`
	Password        *string     `json:"password"`
	StudentID       *string     `json:"studentId"`
	Bio             *string     `json:"bio"`
	ProfileImageURL *string     `json:"profileImageUrl"`
	IsVerified      *bool       `json:"isVerified"`
	Suspended       *bool       `json:"suspended"`
	SuspendedAt     *httpx.Time `json:"suspendedAt"`
	Deleted         *bool       `json:"deleted"`
	DeletedAt       *httpx.Time `json:"deletedAt"`
	Role            *string     `json:"role"`
	CreatedAt       *httpx.Time `json:"createdAt"`
}

type userRow struct {
	ID, Username, Email, FullName, Role string
	StudentID, Bio, ProfileImageURL     *string
	IsVerified, Suspended, Deleted      *bool
	SuspendedAt, DeletedAt, CreatedAt   *time.Time
}

const userCols = `id, username, email, full_name, role, student_id, bio, profile_image_url,
	is_verified, suspended, deleted, suspended_at, deleted_at, created_at`

func scanUser(row pgx.Row) (*userRow, error) {
	var u userRow
	err := row.Scan(&u.ID, &u.Username, &u.Email, &u.FullName, &u.Role, &u.StudentID, &u.Bio, &u.ProfileImageURL,
		&u.IsVerified, &u.Suspended, &u.Deleted, &u.SuspendedAt, &u.DeletedAt, &u.CreatedAt)
	if err != nil {
		return nil, err
	}
	return &u, nil
}

// full is what the account owner and admins see.
func (u *userRow) full() UserDTO {
	role := u.Role
	return UserDTO{
		ID: u.ID, Username: u.Username, Email: &u.Email, FullName: u.FullName,
		StudentID: u.StudentID, Bio: u.Bio, ProfileImageURL: u.ProfileImageURL,
		IsVerified: u.IsVerified, Suspended: u.Suspended, SuspendedAt: httpx.TimePtr(u.SuspendedAt),
		Deleted: u.Deleted, DeletedAt: httpx.TimePtr(u.DeletedAt), Role: &role, CreatedAt: httpx.TimePtr(u.CreatedAt),
	}
}

// public is what everyone else sees: no email, student id or moderation state.
func (u *userRow) public() UserDTO {
	return UserDTO{
		ID: u.ID, Username: u.Username, FullName: u.FullName, Bio: u.Bio,
		ProfileImageURL: u.ProfileImageURL, IsVerified: u.IsVerified, CreatedAt: httpx.TimePtr(u.CreatedAt),
	}
}

func (u *userRow) visibleTo(p *auth.Principal) UserDTO {
	if p != nil && (p.ID == u.ID || p.IsAdmin()) {
		return u.full()
	}
	return u.public()
}

// ---------------------------------------------------------------------------
// validation
// ---------------------------------------------------------------------------

type userInput struct {
	Username        string  `json:"username"`
	Email           string  `json:"email"`
	FullName        string  `json:"fullName"`
	Password        string  `json:"password"`
	StudentID       *string `json:"studentId"`
	Bio             *string `json:"bio"`
	ProfileImageURL *string `json:"profileImageUrl"`
}

func validateEmail(e string) bool {
	if len(e) > 100 {
		return false
	}
	addr, err := mail.ParseAddress(e)
	return err == nil && addr.Address == e && strings.Contains(e[strings.LastIndex(e, "@"):], ".")
}

func (in *userInput) validate(needPassword bool) []string {
	var errs []string
	if blank(in.Username) {
		errs = append(errs, "username must not be blank")
	} else if utf8.RuneCountInString(in.Username) > 50 {
		errs = append(errs, "username size must be at most 50")
	}
	if blank(in.Email) {
		errs = append(errs, "email must not be blank")
	} else if !validateEmail(in.Email) {
		errs = append(errs, "email must be a well-formed email address")
	}
	if blank(in.FullName) {
		errs = append(errs, "fullName must not be blank")
	} else if utf8.RuneCountInString(in.FullName) > 100 {
		errs = append(errs, "fullName size must be at most 100")
	}
	if needPassword {
		if blank(in.Password) {
			errs = append(errs, "password must not be blank")
		} else if utf8.RuneCountInString(in.Password) < 8 {
			errs = append(errs, "password size must be at least 8")
		} else if len(in.Password) > 72 {
			errs = append(errs, "password must be at most 72 bytes")
		}
	}
	if in.StudentID != nil && utf8.RuneCountInString(*in.StudentID) > 20 {
		errs = append(errs, "studentId size must be at most 20")
	}
	if in.Bio != nil && utf8.RuneCountInString(*in.Bio) > 500 {
		errs = append(errs, "bio size must be at most 500")
	}
	if in.ProfileImageURL != nil && utf8.RuneCountInString(*in.ProfileImageURL) > 500 {
		errs = append(errs, "profileImageUrl size must be at most 500")
	}
	return errs
}

func validationFailed(w http.ResponseWriter, errs []string) {
	httpx.Text(w, http.StatusBadRequest, "Validation failed: "+strings.Join(errs, "; "))
}

// reserved names used to be an implicit admin back door; nobody may register them.
func reservedIdentity(username, email string) bool {
	return strings.EqualFold(strings.TrimSpace(username), "admin") ||
		strings.EqualFold(strings.TrimSpace(email), "admin@sjsu.edu")
}

// ---------------------------------------------------------------------------
// handlers
// ---------------------------------------------------------------------------

func (a *App) login(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if !httpx.DecodeJSON(w, r, &in) {
		return
	}
	var hash string
	var u *userRow
	row := a.pool.QueryRow(r.Context(), `SELECT `+userCols+`, password FROM users WHERE lower(email) = lower($1)`, in.Email)
	var tmp userRow
	err := row.Scan(&tmp.ID, &tmp.Username, &tmp.Email, &tmp.FullName, &tmp.Role, &tmp.StudentID, &tmp.Bio, &tmp.ProfileImageURL,
		&tmp.IsVerified, &tmp.Suspended, &tmp.Deleted, &tmp.SuspendedAt, &tmp.DeletedAt, &tmp.CreatedAt, &hash)
	switch {
	case err == nil:
		u = &tmp
	case errors.Is(err, pgx.ErrNoRows):
		auth.DummyCheck(in.Password)
		httpx.Text(w, http.StatusUnauthorized, "Invalid credentials")
		return
	default:
		dbError(w, r, err)
		return
	}
	if u.Deleted != nil && *u.Deleted {
		httpx.Text(w, http.StatusUnauthorized, "Your account has been deleted, you cannot access the application")
		return
	}
	if !auth.CheckPassword(hash, in.Password) {
		httpx.Text(w, http.StatusUnauthorized, "Invalid credentials")
		return
	}
	// Suspended users may sign in (the UI shows the restriction); they just
	// cannot post.
	httpx.JSON(w, http.StatusOK, map[string]any{"user": u.full(), "token": a.auth.Issue(u.ID)})
}

func (a *App) register(w http.ResponseWriter, r *http.Request) {
	var in userInput
	if !httpx.DecodeJSON(w, r, &in) {
		return
	}
	if errs := in.validate(true); len(errs) > 0 {
		validationFailed(w, errs)
		return
	}
	in.Username, in.Email = strings.TrimSpace(in.Username), strings.TrimSpace(in.Email)
	if reservedIdentity(in.Username, in.Email) {
		httpx.Text(w, http.StatusBadRequest, "Username already exists")
		return
	}
	ctx := r.Context()
	var exists bool
	if err := a.pool.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM users WHERE lower(username)=lower($1))`, in.Username).Scan(&exists); err != nil {
		dbError(w, r, err)
		return
	}
	if exists {
		httpx.Text(w, http.StatusBadRequest, "Username already exists")
		return
	}
	if err := a.pool.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM users WHERE lower(email)=lower($1))`, in.Email).Scan(&exists); err != nil {
		dbError(w, r, err)
		return
	}
	if exists {
		httpx.Text(w, http.StatusBadRequest, "Email already exists")
		return
	}
	hash, err := auth.HashPassword(in.Password)
	if err != nil {
		dbError(w, r, err)
		return
	}
	id := newID()
	row := a.pool.QueryRow(ctx, `INSERT INTO users (id, username, email, password, full_name, student_id, bio, profile_image_url,
			is_verified, suspended, deleted, role, created_at, updated_at)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,false,false,false,'USER',(now() at time zone 'utc'),(now() at time zone 'utc'))
		RETURNING `+userCols, id, in.Username, in.Email, hash, in.FullName, in.StudentID, in.Bio, in.ProfileImageURL)
	u, err := scanUser(row)
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" { // lost a race with a concurrent signup
			httpx.Text(w, http.StatusBadRequest, "Username or email already exists")
			return
		}
		dbError(w, r, err)
		return
	}
	a.stats.Publish()
	httpx.JSON(w, http.StatusCreated, map[string]any{"user": u.full(), "token": a.auth.Issue(u.ID)})
}

func (a *App) getUser(w http.ResponseWriter, r *http.Request) {
	u, err := scanUser(a.pool.QueryRow(r.Context(), `SELECT `+userCols+` FROM users WHERE id = $1`, r.PathValue("id")))
	a.respondUser(w, r, u, err)
}

func (a *App) getUserByUsername(w http.ResponseWriter, r *http.Request) {
	u, err := scanUser(a.pool.QueryRow(r.Context(), `SELECT `+userCols+` FROM users WHERE username = $1`, r.PathValue("username")))
	a.respondUser(w, r, u, err)
}

func (a *App) respondUser(w http.ResponseWriter, r *http.Request, u *userRow, err error) {
	if errors.Is(err, pgx.ErrNoRows) {
		w.WriteHeader(http.StatusNotFound)
		return
	}
	if err != nil {
		dbError(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusOK, u.visibleTo(auth.From(r.Context())))
}

// listUsers returns every account including email and student id, so it is
// admin-only (it used to be open to anonymous callers).
func (a *App) listUsers(w http.ResponseWriter, r *http.Request) {
	if a.requireAdmin(w, r) == nil {
		return
	}
	a.writeUserList(w, r, 0)
}

func (a *App) adminListUsers(w http.ResponseWriter, r *http.Request) {
	if a.requireAdmin(w, r) == nil {
		return
	}
	a.writeUserList(w, r, 0)
}

func (a *App) adminRecentUsers(w http.ResponseWriter, r *http.Request) {
	if a.requireAdmin(w, r) == nil {
		return
	}
	limit := 5
	if v := r.URL.Query().Get("limit"); v != "" {
		n, err := strconv.Atoi(v)
		if err != nil {
			httpx.SpringError(w, r, http.StatusBadRequest, "Invalid limit parameter")
			return
		}
		if n > 0 {
			limit = n
		}
	}
	if limit > 100 {
		limit = 100
	}
	a.writeUserList(w, r, limit)
}

func (a *App) writeUserList(w http.ResponseWriter, r *http.Request, limit int) {
	q := `SELECT ` + userCols + ` FROM users ORDER BY created_at DESC`
	args := []any{}
	if limit > 0 {
		q += ` LIMIT $1`
		args = append(args, limit)
	}
	rows, err := a.pool.Query(r.Context(), q, args...)
	if err != nil {
		dbError(w, r, err)
		return
	}
	defer rows.Close()
	out := []UserDTO{}
	for rows.Next() {
		u, err := scanUser(rows)
		if err != nil {
			dbError(w, r, err)
			return
		}
		out = append(out, u.full())
	}
	if rows.Err() != nil {
		dbError(w, r, rows.Err())
		return
	}
	httpx.JSON(w, http.StatusOK, out)
}

func (a *App) checkUsername(w http.ResponseWriter, r *http.Request) {
	name := r.URL.Query().Get("username")
	if name == "" {
		httpx.SpringError(w, r, http.StatusBadRequest, "Required parameter 'username' is not present")
		return
	}
	var exists bool
	if err := a.pool.QueryRow(r.Context(), `SELECT EXISTS(SELECT 1 FROM users WHERE lower(username)=lower($1))`, name).Scan(&exists); err != nil {
		dbError(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusOK, exists || reservedIdentity(name, ""))
}

func (a *App) checkEmail(w http.ResponseWriter, r *http.Request) {
	email := r.URL.Query().Get("email")
	if email == "" {
		httpx.SpringError(w, r, http.StatusBadRequest, "Required parameter 'email' is not present")
		return
	}
	var exists bool
	if err := a.pool.QueryRow(r.Context(), `SELECT EXISTS(SELECT 1 FROM users WHERE lower(email)=lower($1))`, email).Scan(&exists); err != nil {
		dbError(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusOK, exists || reservedIdentity("", email))
}

func (a *App) updateUser(w http.ResponseWriter, r *http.Request) {
	p := a.requireUser(w, r)
	if p == nil {
		return
	}
	id := r.PathValue("id")
	if p.ID != id {
		httpx.Text(w, http.StatusForbidden, "Not authorized")
		return
	}
	var in userInput
	if !httpx.DecodeJSON(w, r, &in) {
		return
	}
	if errs := in.validate(false); len(errs) > 0 { // password is not part of a profile update
		validationFailed(w, errs)
		return
	}
	u, err := scanUser(a.pool.QueryRow(r.Context(), `UPDATE users SET full_name=$2, student_id=$3, bio=$4, profile_image_url=$5,
			updated_at=(now() at time zone 'utc') WHERE id=$1 RETURNING `+userCols,
		id, in.FullName, in.StudentID, in.Bio, in.ProfileImageURL))
	if errors.Is(err, pgx.ErrNoRows) {
		httpx.Text(w, http.StatusBadRequest, "User not found")
		return
	}
	if err != nil {
		dbError(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusOK, u.full())
}

// deleteUser closes the caller's own account. It is a soft delete (like the
// admin variant): hard deleting failed in the Java app because listings,
// messages and view history reference the user.
func (a *App) deleteUser(w http.ResponseWriter, r *http.Request) {
	p := a.requireUser(w, r)
	if p == nil {
		return
	}
	if p.ID != r.PathValue("id") {
		httpx.Text(w, http.StatusForbidden, "Not authorized")
		return
	}
	if err := a.softDeleteUser(r, p.ID); err != nil {
		httpx.Text(w, http.StatusBadRequest, err.Error())
		return
	}
	a.stats.Publish()
	httpx.OK(w)
}

func (a *App) softDeleteUser(r *http.Request, id string) error {
	tag, err := a.pool.Exec(r.Context(), `UPDATE users SET deleted=true, deleted_at=(now() at time zone 'utc'),
		updated_at=(now() at time zone 'utc') WHERE id=$1`, id)
	if err != nil {
		return errors.New("Failed to delete user")
	}
	if tag.RowsAffected() == 0 {
		return errors.New("User not found")
	}
	a.stats.Publish()
	return nil
}

func (a *App) adminSuspendUser(w http.ResponseWriter, r *http.Request) {
	admin := a.requireAdmin(w, r)
	if admin == nil {
		return
	}
	var body struct {
		Suspended bool `json:"suspended"`
	}
	if r.ContentLength != 0 {
		if !httpx.DecodeJSON(w, r, &body) {
			return
		}
	}
	id := r.PathValue("id")
	if blank(id) {
		httpx.Text(w, http.StatusBadRequest, "Invalid user id")
		return
	}
	if id == admin.ID {
		httpx.Text(w, http.StatusBadRequest, "Admins cannot suspend themselves")
		return
	}
	var tag pgconn.CommandTag
	var err error
	if body.Suspended {
		tag, err = a.pool.Exec(r.Context(), `UPDATE users SET suspended=true, suspended_at=(now() at time zone 'utc'),
			updated_at=(now() at time zone 'utc') WHERE id=$1`, id)
	} else {
		tag, err = a.pool.Exec(r.Context(), `UPDATE users SET suspended=false, suspended_at=NULL,
			updated_at=(now() at time zone 'utc') WHERE id=$1`, id)
	}
	if err != nil {
		dbError(w, r, err)
		return
	}
	if tag.RowsAffected() == 0 {
		httpx.Text(w, http.StatusBadRequest, "User not found")
		return
	}
	a.stats.Publish()
	if body.Suspended {
		httpx.Text(w, http.StatusOK, "User suspended")
	} else {
		httpx.Text(w, http.StatusOK, "User unsuspended")
	}
}

func (a *App) adminDeleteUser(w http.ResponseWriter, r *http.Request) {
	admin := a.requireAdmin(w, r)
	if admin == nil {
		return
	}
	id := r.PathValue("id")
	if blank(id) {
		httpx.Text(w, http.StatusBadRequest, "Invalid user id")
		return
	}
	if id == admin.ID {
		httpx.Text(w, http.StatusBadRequest, "Admins cannot delete their own account")
		return
	}
	if err := a.softDeleteUser(r, id); err != nil {
		httpx.Text(w, http.StatusBadRequest, err.Error())
		return
	}
	a.stats.Publish()
	httpx.Text(w, http.StatusOK, "User deleted")
}
