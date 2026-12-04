package githubauth

import (
	"encoding/json"
	"net/http"
	"os"
	"sync"

	"mercury.ai/bridge/pkg/keystore"
	"mercury.ai/bridge/pkg/security"
)

// Handler serves GitHub OAuth device flow endpoints.
type Handler struct {
	store    *keystore.Store
	pending  map[string]*pendingAuth
	mu       sync.Mutex
}

type pendingAuth struct {
	DeviceCode string
	Interval   int
}

// NewHandler creates a GitHub auth handler.
func NewHandler(store *keystore.Store) *Handler {
	return &Handler{
		store:   store,
		pending: make(map[string]*pendingAuth),
	}
}

// ServeHTTP routes /api/github/auth requests.
func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	userID := security.UserIDFromContext(r.Context())
	if userID == "" {
		w.WriteHeader(http.StatusUnauthorized)
		json.NewEncoder(w).Encode(map[string]string{"error": "authentication required"})
		return
	}

	clientID := os.Getenv("MERCURY_GITHUB_CLIENT_ID")
	if clientID == "" {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "MERCURY_GITHUB_CLIENT_ID not configured"})
		return
	}

	switch r.Method {
	case http.MethodPost:
		h.handleStartFlow(w, r, userID, clientID)
	case http.MethodGet:
		h.handlePollToken(w, r, userID, clientID)
	case http.MethodDelete:
		h.handleDisconnect(w, r, userID)
	default:
		w.WriteHeader(http.StatusMethodNotAllowed)
	}
}

func (h *Handler) handleStartFlow(w http.ResponseWriter, r *http.Request, userID, clientID string) {
	dcr, err := StartDeviceFlow(clientID)
	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": err.Error()})
		return
	}

	h.mu.Lock()
	h.pending[userID] = &pendingAuth{
		DeviceCode: dcr.DeviceCode,
		Interval:   dcr.Interval,
	}
	h.mu.Unlock()

	json.NewEncoder(w).Encode(map[string]interface{}{
		"user_code":        dcr.UserCode,
		"verification_uri": dcr.VerificationURI,
		"expires_in":       dcr.ExpiresIn,
		"interval":         dcr.Interval,
	})
}

func (h *Handler) handlePollToken(w http.ResponseWriter, r *http.Request, userID, clientID string) {
	h.mu.Lock()
	pending, ok := h.pending[userID]
	h.mu.Unlock()

	if !ok {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "no pending auth, POST first"})
		return
	}

	tr, err := PollToken(clientID, pending.DeviceCode, pending.Interval)
	if err != nil {
		json.NewEncoder(w).Encode(map[string]interface{}{
			"status": "pending",
			"error":  err.Error(),
		})
		return
	}

	// Store the token encrypted in the keystore
	keys, err := h.store.Load(userID)
	if err != nil || keys == nil {
		keys = &keystore.UserKeys{}
	}
	keys.GitHubToken = tr.AccessToken
	if err := h.store.Save(userID, keys); err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "failed to save token"})
		return
	}

	h.mu.Lock()
	delete(h.pending, userID)
	h.mu.Unlock()

	json.NewEncoder(w).Encode(map[string]interface{}{
		"status": "connected",
		"scope":  tr.Scope,
	})
}

func (h *Handler) handleDisconnect(w http.ResponseWriter, r *http.Request, userID string) {
	keys, err := h.store.Load(userID)
	if err == nil && keys != nil {
		keys.GitHubToken = ""
		h.store.Save(userID, keys)
	}
	json.NewEncoder(w).Encode(map[string]string{"status": "disconnected"})
}
