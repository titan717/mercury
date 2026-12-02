// Package metering tracks per-user AI usage (tokens, requests) and enforces limits.
// Data is stored in a SQLite database for persistence across restarts.
package metering

import (
	"database/sql"
	"fmt"
	"sync"
	"time"

	_ "modernc.org/sqlite"
)

// Limits defines per-user usage caps.
type Limits struct {
	MaxRequestsPerHour  int64 `json:"max_requests_per_hour"`
	MaxTokensPerHour    int64 `json:"max_tokens_per_hour"`
	MaxTokensPerDay     int64 `json:"max_tokens_per_day"`
}

// Usage holds current period counters for a user.
type Usage struct {
	UserID         string `json:"user_id"`
	RequestsThisHour int64 `json:"requests_this_hour"`
	TokensThisHour   int64 `json:"tokens_this_hour"`
	TokensToday      int64 `json:"tokens_today"`
}

// Meter tracks and enforces usage limits.
type Meter struct {
	db     *sql.DB
	mu     sync.Mutex
	limits Limits
}

// DefaultLimits returns sensible defaults for a multi-user deployment.
func DefaultLimits() Limits {
	return Limits{
		MaxRequestsPerHour: 100,
		MaxTokensPerHour:   500000,
		MaxTokensPerDay:    5000000,
	}
}

// NewMeter creates a meter backed by a SQLite database at dbPath.
func NewMeter(dbPath string, limits Limits) (*Meter, error) {
	db, err := sql.Open("sqlite", dbPath+"?_journal_mode=WAL&_busy_timeout=5000")
	if err != nil {
		return nil, fmt.Errorf("open metering db: %w", err)
	}

	m := &Meter{db: db, limits: limits}
	if err := m.init(); err != nil {
		db.Close()
		return nil, err
	}
	return m, nil
}

func (m *Meter) init() error {
	_, err := m.db.Exec(`
		CREATE TABLE IF NOT EXISTS usage_events (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			user_id TEXT NOT NULL,
			agent TEXT NOT NULL,
			model TEXT NOT NULL,
			input_tokens INTEGER DEFAULT 0,
			output_tokens INTEGER DEFAULT 0,
			created_at DATETIME DEFAULT CURRENT_TIMESTAMP
		);
		CREATE INDEX IF NOT EXISTS idx_usage_user_time ON usage_events(user_id, created_at);
	`)
	return err
}

// Record logs a completed agent request with its token usage.
func (m *Meter) Record(userID, agent, model string, inputTokens, outputTokens int64) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	_, err := m.db.Exec(
		`INSERT INTO usage_events (user_id, agent, model, input_tokens, output_tokens) VALUES (?, ?, ?, ?, ?)`,
		userID, agent, model, inputTokens, outputTokens,
	)
	return err
}

// Check verifies whether a user has remaining quota. Returns an error if any limit is exceeded.
func (m *Meter) Check(userID string) error {
	usage, err := m.GetUsage(userID)
	if err != nil {
		return err
	}
	if m.limits.MaxRequestsPerHour > 0 && usage.RequestsThisHour >= m.limits.MaxRequestsPerHour {
		return fmt.Errorf("rate limit exceeded: %d requests/hour", m.limits.MaxRequestsPerHour)
	}
	if m.limits.MaxTokensPerHour > 0 && usage.TokensThisHour >= m.limits.MaxTokensPerHour {
		return fmt.Errorf("token limit exceeded: %d tokens/hour", m.limits.MaxTokensPerHour)
	}
	if m.limits.MaxTokensPerDay > 0 && usage.TokensToday >= m.limits.MaxTokensPerDay {
		return fmt.Errorf("daily token limit exceeded: %d tokens/day", m.limits.MaxTokensPerDay)
	}
	return nil
}

// GetUsage returns the current hour's and today's usage for a user.
func (m *Meter) GetUsage(userID string) (*Usage, error) {
	now := time.Now().UTC()
	hourAgo := now.Add(-time.Hour)
	dayStart := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, time.UTC)

	u := &Usage{UserID: userID}

	row := m.db.QueryRow(
		`SELECT COUNT(*), COALESCE(SUM(input_tokens + output_tokens), 0) FROM usage_events WHERE user_id = ? AND created_at >= ?`,
		userID, hourAgo.Format(time.RFC3339),
	)
	if err := row.Scan(&u.RequestsThisHour, &u.TokensThisHour); err != nil {
		return nil, fmt.Errorf("query hourly usage: %w", err)
	}

	row2 := m.db.QueryRow(
		`SELECT COALESCE(SUM(input_tokens + output_tokens), 0) FROM usage_events WHERE user_id = ? AND created_at >= ?`,
		userID, dayStart.Format(time.RFC3339),
	)
	if err := row2.Scan(&u.TokensToday); err != nil {
		return nil, fmt.Errorf("query daily usage: %w", err)
	}

	return u, nil
}

// SetLimits updates the enforced limits at runtime.
func (m *Meter) SetLimits(l Limits) {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.limits = l
}

// Close releases the database connection.
func (m *Meter) Close() error {
	return m.db.Close()
}
