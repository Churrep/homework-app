
CREATE TABLE users (
    id BIGSERIAL PRIMARY KEY,

    login VARCHAR(32) NOT NULL,
    email VARCHAR(255) NOT NULL,
    password_hash TEXT NOT NULL,

    role VARCHAR(20) NOT NULL DEFAULT 'user'
        CHECK (role IN ('user', 'moderator', 'admin')),

    display_name VARCHAR(100) NOT NULL DEFAULT '',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX users_login_lower_uidx
    ON users (LOWER(login));

CREATE UNIQUE INDEX users_email_lower_uidx
    ON users (LOWER(email));
