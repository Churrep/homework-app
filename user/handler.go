package user

import (
	"encoding/json"
	"errors"
	"net/http"
)

type Handler struct {
	service *Service
}
type loginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

func NewHandler(service *Service) *Handler {
	return &Handler{service: service}
}

type registerRequest struct {
	Login       string `json:"login"`
	Email       string `json:"email"`
	Password    string `json:"password"`
	DisplayName string `json:"display_name"`
}

func (h *Handler) Register(
	w http.ResponseWriter,
	r *http.Request,
) {
	w.Header().Set("Content-Type", "application/json")

	var req registerRequest

	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()

	if err := decoder.Decode(&req); err != nil {
		http.Error(w, `{"error":"invalid JSON"}`, http.StatusBadRequest)
		return
	}

	u, err := h.service.Register(
		r.Context(),
		req.Login,
		req.Email,
		req.Password,
		req.DisplayName,
	)

	if err != nil {
		switch {
		case errors.Is(err, ErrInvalidInput):
			http.Error(w, `{"error":"invalid registration data"}`,
				http.StatusBadRequest)

		case errors.Is(err, ErrAlreadyExists):
			http.Error(w, `{"error":"login or email already exists"}`,
				http.StatusConflict)

		default:
			http.Error(w, `{"error":"internal server error"}`,
				http.StatusInternalServerError)
		}
		return
	}

	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(u)
}
func (h *Handler) Login(
	w http.ResponseWriter,
	r *http.Request,
) {
	w.Header().Set("Content-Type", "application/json")

	var req loginRequest

	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()

	if err := decoder.Decode(&req); err != nil {
		http.Error(w, `{"error":"invalid JSON"}`, http.StatusBadRequest)
		return
	}

	u, err := h.service.Login(
		r.Context(),
		req.Email,
		req.Password,
	)

	if err != nil {
		if errors.Is(err, ErrInvalidCredentials) {
			http.Error(w, `{"error":"invalid email or password"}`,
				http.StatusUnauthorized)
			return
		}

		http.Error(w, `{"error":"internal server error"}`,
			http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(u)
}
