// Package keystore provides encrypted-at-rest storage for per-user AI provider
// keys (OpenRouter, Anthropic, OpenAI, GitHub tokens, etc.).
// Keys are encrypted with AES-256-GCM using a server-level master key derived
// from the MERCURY_KEYSTORE_SECRET environment variable.
package keystore

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"sync"
)

// Store manages encrypted per-user key storage.
type Store struct {
	dir    string
	gcm    cipher.AEAD
	mu     sync.RWMutex
}

// UserKeys holds all AI provider keys for a single user.
type UserKeys struct {
	OpenRouterKey  string `json:"openrouter_key,omitempty"`
	AnthropicKey   string `json:"anthropic_key,omitempty"`
	OpenAIKey      string `json:"openai_key,omitempty"`
	GeminiKey      string `json:"gemini_key,omitempty"`
	GitHubToken    string `json:"github_token,omitempty"`
	CustomProvider map[string]string `json:"custom_providers,omitempty"`
}

// NewStore creates a key store at dir, encrypted with the given master secret.
// If masterSecret is empty, reads MERCURY_KEYSTORE_SECRET from env.
func NewStore(dir, masterSecret string) (*Store, error) {
	if masterSecret == "" {
		masterSecret = os.Getenv("MERCURY_KEYSTORE_SECRET")
	}
	if masterSecret == "" {
		return nil, fmt.Errorf("MERCURY_KEYSTORE_SECRET not set; cannot initialize key store")
	}
	if dir == "" {
		home, _ := os.UserHomeDir()
		dir = filepath.Join(home, ".mercury", "keystore")
	}
	if err := os.MkdirAll(dir, 0700); err != nil {
		return nil, fmt.Errorf("create keystore dir: %w", err)
	}

	// Derive a 32-byte key from the master secret
	hash := sha256.Sum256([]byte(masterSecret))
	block, err := aes.NewCipher(hash[:])
	if err != nil {
		return nil, fmt.Errorf("create cipher: %w", err)
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return nil, fmt.Errorf("create gcm: %w", err)
	}

	return &Store{dir: dir, gcm: gcm}, nil
}

func (s *Store) filePath(userID string) string {
	h := sha256.Sum256([]byte(userID))
	return filepath.Join(s.dir, fmt.Sprintf("%x.enc", h[:16]))
}

// Save encrypts and stores the user's keys.
func (s *Store) Save(userID string, keys *UserKeys) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	data, err := json.Marshal(keys)
	if err != nil {
		return fmt.Errorf("marshal keys: %w", err)
	}

	nonce := make([]byte, s.gcm.NonceSize())
	if _, err := io.ReadFull(rand.Reader, nonce); err != nil {
		return fmt.Errorf("generate nonce: %w", err)
	}

	ciphertext := s.gcm.Seal(nonce, nonce, data, []byte(userID))
	return os.WriteFile(s.filePath(userID), ciphertext, 0600)
}

// Load decrypts and returns the user's keys. Returns empty UserKeys if none stored.
func (s *Store) Load(userID string) (*UserKeys, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	data, err := os.ReadFile(s.filePath(userID))
	if err != nil {
		if os.IsNotExist(err) {
			return &UserKeys{}, nil
		}
		return nil, fmt.Errorf("read keys: %w", err)
	}

	nonceSize := s.gcm.NonceSize()
	if len(data) < nonceSize {
		return nil, fmt.Errorf("ciphertext too short")
	}

	nonce, ciphertext := data[:nonceSize], data[nonceSize:]
	plaintext, err := s.gcm.Open(nil, nonce, ciphertext, []byte(userID))
	if err != nil {
		return nil, fmt.Errorf("decrypt keys: %w", err)
	}

	var keys UserKeys
	if err := json.Unmarshal(plaintext, &keys); err != nil {
		return nil, fmt.Errorf("unmarshal keys: %w", err)
	}
	return &keys, nil
}

// Delete removes a user's stored keys.
func (s *Store) Delete(userID string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	err := os.Remove(s.filePath(userID))
	if os.IsNotExist(err) {
		return nil
	}
	return err
}
