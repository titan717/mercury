// Package shutdown provides coordinated graceful shutdown for the Mercury AI bridge.
// It listens for SIGINT/SIGTERM, runs registered cleanup functions in order,
// and enforces a timeout so the process never hangs.
package shutdown

import (
	"context"
	"os"
	"os/signal"
	"sync"
	"syscall"
	"time"

	"mercury.ai/bridge/pkg/logging"
)

// Hook is a named cleanup function called during shutdown.
type Hook struct {
	Name string
	Fn   func(ctx context.Context) error
}

// Coordinator manages graceful shutdown.
type Coordinator struct {
	mu      sync.Mutex
	hooks   []Hook
	timeout time.Duration
	log     *logging.Logger
}

// New creates a coordinator with the given shutdown timeout.
func New(timeout time.Duration) *Coordinator {
	return &Coordinator{
		timeout: timeout,
		log:     logging.Default().WithField("component", "shutdown"),
	}
}

// Register adds a cleanup hook. Hooks run in reverse registration order (LIFO).
func (c *Coordinator) Register(name string, fn func(ctx context.Context) error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.hooks = append(c.hooks, Hook{Name: name, Fn: fn})
}

// Wait blocks until SIGINT or SIGTERM, then runs all hooks with a deadline.
func (c *Coordinator) Wait() {
	sigCh := make(chan os.Signal, 1)
	signal.Notify(sigCh, syscall.SIGINT, syscall.SIGTERM)
	sig := <-sigCh
	c.log.WithField("signal", sig.String()).Info("shutdown signal received")
	c.Execute()
}

// Execute runs all registered hooks in LIFO order within the timeout.
func (c *Coordinator) Execute() {
	c.mu.Lock()
	hooks := make([]Hook, len(c.hooks))
	copy(hooks, c.hooks)
	c.mu.Unlock()

	ctx, cancel := context.WithTimeout(context.Background(), c.timeout)
	defer cancel()

	for i := len(hooks) - 1; i >= 0; i-- {
		h := hooks[i]
		c.log.WithField("hook", h.Name).Info("running shutdown hook")
		if err := h.Fn(ctx); err != nil {
			c.log.WithField("hook", h.Name).WithError(err).Error("shutdown hook failed")
		}
		if ctx.Err() != nil {
			c.log.Error("shutdown timeout exceeded, remaining hooks skipped")
			break
		}
	}
	c.log.Info("shutdown complete")
}

