// Package ratelimit provides a simple per-IP token-bucket rate limiter for HTTP handlers.
package ratelimit

import (
	"net/http"
	"sync"
	"time"
)

// Limiter enforces a maximum number of requests per window per IP.
type Limiter struct {
	mu       sync.Mutex
	buckets  map[string]*bucket
	rate     int
	window   time.Duration
}

type bucket struct {
	tokens int
	last   time.Time
}

// New creates a limiter allowing `rate` requests per `window` per IP.
func New(rate int, window time.Duration) *Limiter {
	l := &Limiter{
		buckets: make(map[string]*bucket),
		rate:    rate,
		window:  window,
	}
	go l.cleanup()
	return l
}

func (l *Limiter) cleanup() {
	ticker := time.NewTicker(l.window * 2)
	defer ticker.Stop()
	for range ticker.C {
		l.mu.Lock()
		now := time.Now()
		for ip, b := range l.buckets {
			if now.Sub(b.last) > l.window*2 {
				delete(l.buckets, ip)
			}
		}
		l.mu.Unlock()
	}
}

// Allow checks whether the given IP may proceed.
func (l *Limiter) Allow(ip string) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	now := time.Now()
	b, ok := l.buckets[ip]
	if !ok || now.Sub(b.last) > l.window {
		l.buckets[ip] = &bucket{tokens: l.rate - 1, last: now}
		return true
	}
	if b.tokens <= 0 {
		return false
	}
	b.tokens--
	b.last = now
	return true
}

// Middleware wraps an http.Handler with per-IP rate limiting.
func (l *Limiter) Middleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		ip := r.RemoteAddr
		if fwd := r.Header.Get("X-Forwarded-For"); fwd != "" {
			ip = fwd
		}
		if !l.Allow(ip) {
			w.Header().Set("Content-Type", "application/json")
			w.Header().Set("Retry-After", "60")
			w.WriteHeader(http.StatusTooManyRequests)
			w.Write([]byte(`{"error":"rate_limited","message":"Too many requests. Slow down."}`))
			return
		}
		next.ServeHTTP(w, r)
	})
}

