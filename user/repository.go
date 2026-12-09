package user

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

var ErrAlreadyExists = errors.New("user already exists")
var ErrUserNotFound = errors.New("user not found")

type Repository interface {
	Create(ctx context.Context, u *User) error
	FindByEmail(ctx context.Context, email string) (*User, error)
}

type PostgresRepository struct {
	pool *pgxpool.Pool
}

func NewPostgresRepository(pool *pgxpool.Pool) *PostgresRepository {
	return &PostgresRepository{pool: pool}
}

func (r *PostgresRepository) Create(
	ctx context.Context,
	u *User,
) error {
	query := `
        INSERT INTO users (
            login,
            email,
            password_hash,
            role,
            display_name
        )
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id, created_at, updated_at
    `

	err := r.pool.QueryRow(
		ctx,
		query,
		u.Login,
		u.Email,
		u.PasswordHash,
		u.Role,
		u.DisplayName,
	).Scan(
		&u.ID,
		&u.CreatedAt,
		&u.UpdatedAt,
	)

	if err != nil {
		var pgErr *pgconn.PgError

		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			return ErrAlreadyExists
		}

		return fmt.Errorf("create user: %w", err)
	}

	return nil
}
func (r *PostgresRepository) FindByEmail(
	ctx context.Context,
	email string,
) (*User, error) {
	query := `
        SELECT
            id,
            login,
            email,
            password_hash,
            role,
            display_name,
            created_at,
            updated_at
        FROM users
        WHERE LOWER(email) = LOWER($1)
    `

	u := &User{}

	err := r.pool.QueryRow(ctx, query, email).Scan(
		&u.ID,
		&u.Login,
		&u.Email,
		&u.PasswordHash,
		&u.Role,
		&u.DisplayName,
		&u.CreatedAt,
		&u.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrUserNotFound
		}
		return nil, fmt.Errorf("find user by email: %w", err)
	}

	return u, nil
}
