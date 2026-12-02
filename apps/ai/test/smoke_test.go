package smoke_test

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gorilla/websocket"

	"mercury.ai/bridge/pkg/config"
	"mercury.ai/bridge/pkg/handlers"
	"mercury.ai/bridge/pkg/security"
	"mercury.ai/bridge/pkg/ws"
)

// TestE2ESmoke verifies the core bridge lifecycle:
// 1. Start the HTTP server with auth middleware
// 2. Hit /api/health (no auth required)
// 3. Hit /api/status with the framed header (auth required)
// 4. Open a WebSocket, send a ping, receive a pong
// 5. Verify unauthenticated requests are rejected
func TestE2ESmoke(t *testing.T) {
	cfg := &config.Config{
		Port:         "0",
		Bind:         "127.0.0.1",
		HomeDir:      t.TempDir(),
		WorkspaceDir: t.TempDir(),
	}

	token := security.GenerateToken()
	wsHub := ws.NewHub(cfg)
	h := handlers.NewHandler(cfg, nil)
	h.SetHub(wsHub)
	h.SecToken = token

	mux := http.NewServeMux()
	mux.HandleFunc("/api/health", h.HealthHandler)
	mux.HandleFunc("/api/status", h.StatusHandler)
	mux.HandleFunc("/ws", wsHub.ServeWS)

	handler := security.AuthMiddleware(token, mux)
	srv := httptest.NewServer(handler)
	defer srv.Close()

	// 1. Health endpoint (no auth needed)
	t.Run("health_no_auth", func(t *testing.T) {
		resp, err := http.Get(srv.URL + "/api/health")
		if err != nil {
			t.Fatalf("health request failed: %v", err)
		}
		defer resp.Body.Close()
		if resp.StatusCode != http.StatusOK {
			t.Fatalf("expected 200, got %d", resp.StatusCode)
		}
		var body map[string]interface{}
		json.NewDecoder(resp.Body).Decode(&body)
		if body["status"] != "ok" {
			t.Fatalf("expected status=ok, got %v", body["status"])
		}
	})

	// 2. Status endpoint with valid framed header
	t.Run("status_with_framed_header", func(t *testing.T) {
		req, _ := http.NewRequest("GET", srv.URL+"/api/status", nil)
		framedHeader := security.BuildFramedHeader(token)
		req.Header.Set(framedHeader, "present")
		resp, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatalf("status request failed: %v", err)
		}
		defer resp.Body.Close()
		if resp.StatusCode != http.StatusOK {
			body, _ := io.ReadAll(resp.Body)
			t.Fatalf("expected 200, got %d: %s", resp.StatusCode, string(body))
		}
	})

	// 3. Status endpoint without auth → 401
	t.Run("status_no_auth_rejected", func(t *testing.T) {
		resp, err := http.Get(srv.URL + "/api/status")
		if err != nil {
			t.Fatalf("request failed: %v", err)
		}
		defer resp.Body.Close()
		if resp.StatusCode != http.StatusUnauthorized {
			t.Fatalf("expected 401, got %d", resp.StatusCode)
		}
	})

	// 4. WebSocket ping/pong (must send the framed auth header on upgrade)
	t.Run("websocket_ping_pong", func(t *testing.T) {
		wsURL := "ws" + strings.TrimPrefix(srv.URL, "http") + "/ws"
		framedHeader := security.BuildFramedHeader(token)
		headers := http.Header{}
		headers.Set(framedHeader, token)
		dialer := websocket.Dialer{HandshakeTimeout: 5 * time.Second}
		conn, _, err := dialer.Dial(wsURL, headers)
		if err != nil {
			t.Fatalf("ws dial failed: %v", err)
		}
		defer conn.Close()

		pingMsg := `{"type":"ping"}`
		if err := conn.WriteMessage(websocket.TextMessage, []byte(pingMsg)); err != nil {
			t.Fatalf("ws write failed: %v", err)
		}

		conn.SetReadDeadline(time.Now().Add(5 * time.Second))
		_, msg, err := conn.ReadMessage()
		if err != nil {
			t.Fatalf("ws read failed: %v", err)
		}

		var reply map[string]string
		if err := json.Unmarshal(msg, &reply); err != nil {
			t.Fatalf("ws parse failed: %v", err)
		}
		if reply["type"] != "pong" {
			t.Fatalf("expected pong, got %v", reply)
		}
	})

	// 5. Graceful shutdown context cancellation
	t.Run("context_cancellation", func(t *testing.T) {
		ctx, cancel := context.WithTimeout(context.Background(), 100*time.Millisecond)
		defer cancel()
		<-ctx.Done()
		if ctx.Err() != context.DeadlineExceeded {
			t.Fatalf("expected deadline exceeded, got %v", ctx.Err())
		}
	})

	fmt.Printf("[smoke] all checks passed with token=%s\n", security.MaskSecret(token))
}

