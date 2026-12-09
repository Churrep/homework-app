package user

import (
	"context"
	"errors"
	"net/mail"
	"strings"
	"unicode/utf8"

	"golang.org/x/crypto/bcrypt"
)

var (
	ErrInvalidInput       = errors.New("invalid registration data")
	ErrInvalidCredentials = errors.New("invalid email or password")
)

type Service struct {
	repo Repository
}

func NewService(repo Repository) *Service {
	return &Service{repo: repo}
}

func (s *Service) Register(
	ctx context.Context,
	login string,
	email string,
	password string,
	displayName string,
) (*User, error) {
	login = strings.TrimSpace(login)
	email = strings.ToLower(strings.TrimSpace(email))
	displayName = strings.TrimSpace(displayName)

	if len(login) < 3 || len(login) > 32 {
		return nil, ErrInvalidInput
	}

	if _, err := mail.ParseAddress(email); err != nil {
		return nil, ErrInvalidInput
	}

	if len(password) < 8 || len(password) > 72 {
		return nil, ErrInvalidInput
	}

	if utf8.RuneCountInString(displayName) > 100 {
		return nil, ErrInvalidInput
	}

	hash, err := bcrypt.GenerateFromPassword(
		[]byte(password),
		bcrypt.DefaultCost,
	)
	if err != nil {
		return nil, err
	}

	u := &User{
		Login:        login,
		Email:        email,
		PasswordHash: string(hash),
		Role:         RoleUser,
		DisplayName:  displayName,
	}

	if err := s.repo.Create(ctx, u); err != nil {
		return nil, err
	}

	return u, nil
}
func (s *Service) Login(
	ctx context.Context,
	email string,
	password string,
) (*User, error) {
	email = strings.ToLower(strings.TrimSpace(email))

	if email == "" || password == "" {
		return nil, ErrInvalidCredentials
	}

	u, err := s.repo.FindByEmail(ctx, email)
	if err != nil {
		if errors.Is(err, ErrUserNotFound) {
			return nil, ErrInvalidCredentials
		}
		return nil, err
	}

	if err := bcrypt.CompareHashAndPassword(
		[]byte(u.PasswordHash),
		[]byte(password),
	); err != nil {
		return nil, ErrInvalidCredentials
	}

	return u, nil
}
