// Package workspace manages per-user isolated workspaces for the Mercury AI bridge.
// Each user gets their own directory tree under a configurable base path, with
// project files, chat history, and agent configuration isolated from other users.
package workspace

import (
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"os"
	"path/filepath"
	"sync"
)

// Manager handles per-user workspace isolation.
type Manager struct {
	baseDir string
	mu      sync.RWMutex
	cache   map[string]string
}

// NewManager creates a workspace manager rooted at baseDir.
// If baseDir is empty, defaults to ~/.mercury/workspaces.
func NewManager(baseDir string) *Manager {
	if baseDir == "" {
		home, _ := os.UserHomeDir()
		baseDir = filepath.Join(home, ".mercury", "workspaces")
	}
	return &Manager{
		baseDir: baseDir,
		cache:   make(map[string]string),
	}
}

func safeID(userID string) string {
	h := sha256.Sum256([]byte(userID))
	return hex.EncodeToString(h[:16])
}

// Path returns the workspace root for a given user, creating it if needed.
func (m *Manager) Path(userID string) (string, error) {
	m.mu.RLock()
	if p, ok := m.cache[userID]; ok {
		m.mu.RUnlock()
		return p, nil
	}
	m.mu.RUnlock()

	sid := safeID(userID)
	wsDir := filepath.Join(m.baseDir, sid)

	m.mu.Lock()
	defer m.mu.Unlock()

	if p, ok := m.cache[userID]; ok {
		return p, nil
	}

	dirs := []string{
		wsDir,
		filepath.Join(wsDir, "projects"),
		filepath.Join(wsDir, "chats"),
		filepath.Join(wsDir, "checkpoints"),
		filepath.Join(wsDir, "memory"),
		filepath.Join(wsDir, ".mercury_bridge"),
	}
	for _, d := range dirs {
		if err := os.MkdirAll(d, 0700); err != nil {
			return "", fmt.Errorf("create workspace dir %s: %w", d, err)
		}
	}

	m.cache[userID] = wsDir
	return wsDir, nil
}

// ProjectsDir returns the projects directory for a user.
func (m *Manager) ProjectsDir(userID string) (string, error) {
	ws, err := m.Path(userID)
	if err != nil {
		return "", err
	}
	return filepath.Join(ws, "projects"), nil
}

// ChatsDir returns the chat history directory for a user.
func (m *Manager) ChatsDir(userID string) (string, error) {
	ws, err := m.Path(userID)
	if err != nil {
		return "", err
	}
	return filepath.Join(ws, "chats"), nil
}

// BridgeConfigDir returns the .mercury_bridge config directory for a user.
func (m *Manager) BridgeConfigDir(userID string) (string, error) {
	ws, err := m.Path(userID)
	if err != nil {
		return "", err
	}
	return filepath.Join(ws, ".mercury_bridge"), nil
}

// Delete removes a user's entire workspace. Use with caution.
func (m *Manager) Delete(userID string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	sid := safeID(userID)
	wsDir := filepath.Join(m.baseDir, sid)
	delete(m.cache, userID)
	return os.RemoveAll(wsDir)
}

// List returns all workspace directory names currently on disk.
func (m *Manager) List() ([]string, error) {
	entries, err := os.ReadDir(m.baseDir)
	if err != nil {
		if os.IsNotExist(err) {
			return nil, nil
		}
		return nil, err
	}
	var ids []string
	for _, e := range entries {
		if e.IsDir() {
			ids = append(ids, e.Name())
		}
	}
	return ids, nil
}

