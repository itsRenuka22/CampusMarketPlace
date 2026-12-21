-- Baseline schema for the Go backend.
--
-- Idempotent on purpose: it works on an empty database AND on a database that
-- was pre-populated by db/init/02_seed.sql (which only creates users, listings,
-- listing_images and messages, without view_count / suspension columns).
--
-- The table definitions mirror the schema the Java backend actually produced
-- (verified by booting it with Hibernate ddl-auto=update), because the Flyway
-- files in the Java project never worked on a clean database.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
    id                 varchar(36) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    username           varchar(50)  NOT NULL,
    email              varchar(100) NOT NULL,
    password           varchar(100) NOT NULL,
    full_name          varchar(100) NOT NULL,
    student_id         varchar(20),
    bio                text,
    profile_image_url  varchar(500),
    is_verified        boolean DEFAULT false,
    created_at         timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at         timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    deleted            boolean DEFAULT false,
    deleted_at         timestamp without time zone,
    suspended          boolean DEFAULT false,
    suspended_at       timestamp without time zone,
    role               varchar(20) NOT NULL DEFAULT 'USER'
);

CREATE TABLE IF NOT EXISTS listings (
    id          varchar(36) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    title       varchar(200) NOT NULL,
    description text,
    price       numeric(38,2) NOT NULL,
    category    varchar(50)  NOT NULL,
    condition   varchar(20)  NOT NULL,
    location    varchar(100) NOT NULL,
    status      varchar(20) DEFAULT 'ACTIVE',
    seller_id   varchar(36) NOT NULL REFERENCES users(id),
    created_at  timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at  timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    view_count  bigint DEFAULT 0
);

CREATE TABLE IF NOT EXISTS listing_images (
    id            varchar(36) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    image_url     varchar(500) NOT NULL,
    is_primary    boolean DEFAULT false,
    display_order integer DEFAULT 0,
    listing_id    varchar(36) NOT NULL REFERENCES listings(id)
);

CREATE TABLE IF NOT EXISTS messages (
    id          varchar(36) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    content     text NOT NULL,
    is_read     boolean DEFAULT false,
    sender_id   varchar(36) NOT NULL REFERENCES users(id),
    receiver_id varchar(36) NOT NULL REFERENCES users(id),
    listing_id  varchar(36) REFERENCES listings(id),
    created_at  timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS listing_views (
    id         bigserial PRIMARY KEY,
    listing_id varchar(36) NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
    user_id    varchar(36) REFERENCES users(id) ON DELETE SET NULL,
    ip_address varchar(45),
    viewed_at  timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS reports (
    id             bigserial PRIMARY KEY,
    listing_id     varchar(255) NOT NULL,
    user_id        varchar(255) NOT NULL,
    reason         varchar(255) NOT NULL,
    notes          varchar(500),
    evidence_url   varchar(255),
    created_at     timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status         varchar(255) NOT NULL DEFAULT 'PENDING',
    updated_at     timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolved_by    varchar(255),
    resolved_at    timestamp without time zone,
    entity_type    varchar(255),
    description    varchar(500),
    reporter_email varchar(255),
    CONSTRAINT reports_reason_check CHECK (reason IN ('SPAM','FRAUD','INAPPROPRIATE_CONTENT','OTHER'))
);

CREATE TABLE IF NOT EXISTS moderation_actions (
    id         bigserial PRIMARY KEY,
    report_id  bigint NOT NULL,
    admin_id   varchar(255) NOT NULL,
    action     varchar(255) NOT NULL,
    notes      varchar(500),
    listing_id varchar(255),
    created_at timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS settings (
    key        varchar(255) PRIMARY KEY,
    value      jsonb,
    updated_by varchar(255),
    updated_at timestamp without time zone
);

CREATE TABLE IF NOT EXISTS settings_audit (
    id         bigserial PRIMARY KEY,
    key_name   varchar(255),
    old_value  jsonb,
    new_value  jsonb,
    changed_by varchar(255),
    changed_at timestamp without time zone,
    operation  varchar(255)
);

CREATE TABLE IF NOT EXISTS chatbot_conversations (
    id           uuid PRIMARY KEY,
    session_id   varchar(255) NOT NULL UNIQUE,
    user_id      varchar(36) REFERENCES users(id) ON DELETE SET NULL,
    current_state varchar(50),
    context_data jsonb,
    created_at   timestamp without time zone,
    updated_at   timestamp without time zone,
    CONSTRAINT chatbot_conversations_current_state_check CHECK (current_state IN
      ('GREETING','UNDERSTANDING_INTENT','GATHERING_DETAILS','SEARCHING','PRESENTING_RESULTS','REFINING','ASSISTING_ACTION','CLOSING','DORMANT'))
);

CREATE TABLE IF NOT EXISTS chatbot_messages (
    id              uuid PRIMARY KEY,
    conversation_id uuid NOT NULL REFERENCES chatbot_conversations(id) ON DELETE CASCADE,
    role            varchar(20) NOT NULL,
    content         text NOT NULL,
    metadata        jsonb,
    created_at      timestamp without time zone,
    CONSTRAINT chatbot_messages_role_check CHECK (role IN ('USER','ASSISTANT','SYSTEM'))
);

CREATE TABLE IF NOT EXISTS chatbot_query_analytics (
    id                 uuid PRIMARY KEY,
    user_id            varchar(36) REFERENCES users(id) ON DELETE SET NULL,
    session_id         varchar(255),
    query              text NOT NULL,
    extracted_keywords text[],
    extracted_category varchar(50),
    extracted_price_min numeric(10,2),
    extracted_price_max numeric(10,2),
    results_count      integer,
    clicked_listing_id varchar(36) REFERENCES listings(id) ON DELETE SET NULL,
    created_at         timestamp without time zone
);

-- Columns that older databases (seeded from db/init) may be missing.
ALTER TABLE users    ADD COLUMN IF NOT EXISTS deleted      boolean DEFAULT false;
ALTER TABLE users    ADD COLUMN IF NOT EXISTS deleted_at   timestamp without time zone;
ALTER TABLE users    ADD COLUMN IF NOT EXISTS suspended    boolean DEFAULT false;
ALTER TABLE users    ADD COLUMN IF NOT EXISTS suspended_at timestamp without time zone;
ALTER TABLE listings ADD COLUMN IF NOT EXISTS view_count   bigint DEFAULT 0;

-- Roles used to be inferred from the username ("admin") or email
-- ("admin@sjsu.edu"). Persist that once, when the column is first introduced,
-- so existing admin accounts keep working. New registrations can no longer
-- claim these names (enforced in the register handler).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema = current_schema() AND table_name = 'users' AND column_name = 'role') THEN
    ALTER TABLE users ADD COLUMN role varchar(20) NOT NULL DEFAULT 'USER';
    UPDATE users SET role = 'ADMIN'
     WHERE lower(username) = 'admin' OR lower(email) = 'admin@sjsu.edu';
  END IF;
END $$;

-- Case-insensitive uniqueness (the Java app compared case-sensitively, which
-- allowed registering "ADMIN" next to "admin").
-- The old app compared usernames/emails case-sensitively, so a database it
-- wrote could hold "Sam" and "sam". Say so clearly instead of failing with a
-- bare index error (and a crash loop) when that happens.
DO $$
DECLARE dup text;
BEGIN
  SELECT string_agg(k, ', ') INTO dup
    FROM (SELECT lower(username) AS k FROM users GROUP BY 1 HAVING count(*) > 1 LIMIT 10) d;
  IF dup IS NOT NULL THEN
    RAISE EXCEPTION 'users.username has entries that differ only by letter case (%). Rename or remove the duplicates, then restart.', dup;
  END IF;
  SELECT string_agg(k, ', ') INTO dup
    FROM (SELECT lower(email) AS k FROM users GROUP BY 1 HAVING count(*) > 1 LIMIT 10) d;
  IF dup IS NOT NULL THEN
    RAISE EXCEPTION 'users.email has entries that differ only by letter case (%). Rename or remove the duplicates, then restart.', dup;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS users_username_lower_key ON users (lower(username));
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_key    ON users (lower(email));

CREATE INDEX IF NOT EXISTS idx_listings_category ON listings (category);
CREATE INDEX IF NOT EXISTS idx_listings_seller   ON listings (seller_id);
CREATE INDEX IF NOT EXISTS idx_listings_status   ON listings (status);
CREATE INDEX IF NOT EXISTS idx_listings_created  ON listings (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_images_listing    ON listing_images (listing_id, display_order);
CREATE INDEX IF NOT EXISTS idx_messages_listing  ON messages (listing_id);
CREATE INDEX IF NOT EXISTS idx_messages_receiver ON messages (receiver_id);
CREATE INDEX IF NOT EXISTS idx_messages_sender   ON messages (sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_created  ON messages (created_at);
CREATE INDEX IF NOT EXISTS idx_reports_listing   ON reports (listing_id);
CREATE INDEX IF NOT EXISTS idx_reports_status    ON reports (status);
CREATE INDEX IF NOT EXISTS idx_chatmsg_conv      ON chatbot_messages (conversation_id, created_at);

-- Unique-view tracking (one row per user, or per IP for anonymous visitors).
CREATE UNIQUE INDEX IF NOT EXISTS uq_listing_views_user
    ON listing_views (listing_id, user_id) WHERE user_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_listing_views_ip
    ON listing_views (listing_id, ip_address) WHERE user_id IS NULL AND ip_address IS NOT NULL;
