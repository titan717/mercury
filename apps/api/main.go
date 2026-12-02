package main

import (
	"crypto/rsa"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

var (
	signingKey *rsa.PrivateKey
	publicKey  *rsa.PublicKey
	keyID      = "mercury-ai-key-1"
	issuer     = "mercury-ai"
)

type TokenRequest struct {
	Username string `json:"username"`
}

type TokenResponse struct {
	Token     string `json:"token"`
	ExpiresAt int64  `json:"expires_at"`
}

type JWKSResponse struct {
	Keys []JWK `json:"keys"`
}

type JWK struct {
	Kty string `json:"kty"`
	Use string `json:"use"`
	Kid string `json:"kid"`
	N   string `json:"n"`
	E   string `json:"e"`
}

func main() {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	if err := loadOrGenerateKeys(); err != nil {
		log.Fatalf("failed to load keys: %v", err)
	}

	http.HandleFunc("/api/v1/tokens/ai", handleTokens)
	http.HandleFunc("/api/v1/jwks", handleJWKS)
	http.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Write([]byte("ok"))
	})

	log.Printf("API server starting on :%s", port)
	log.Fatal(http.ListenAndServe(":"+port, nil))
}

func loadOrGenerateKeys() error {
	privateKey, err := rsa.GenerateKey(nil, 2048)
	if err != nil {
		return err
	}
	signingKey = privateKey
	publicKey = &privateKey.PublicKey
	return nil
}

func handleTokens(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var req TokenRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "invalid request body", http.StatusBadRequest)
		return
	}

	if req.Username == "" {
		http.Error(w, "username required", http.StatusBadRequest)
		return
	}

	now := time.Now()
	exp := now.Add(15 * time.Minute)

	claims := jwt.MapClaims{
		"sub":   "user-" + req.Username,
		"iss":   issuer,
		"iat":   now.Unix(),
		"exp":   exp.Unix(),
		"scope": "ai-service",
		"jti":   fmt.Sprintf("%d", now.UnixNano()),
	}

	token := jwt.NewWithClaims(jwt.SigningMethodRS256, claims)
	token.Header["kid"] = keyID
	signed, err := token.SignedString(signingKey)
	if err != nil {
		log.Printf("failed to sign token: %v", err)
		http.Error(w, "failed to create token", http.StatusInternalServerError)
		return
	}

	response := TokenResponse{
		Token:     signed,
		ExpiresAt: exp.Unix(),
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(response)
}

func handleJWKS(w http.ResponseWriter, r *http.Request) {
	if publicKey == nil {
		http.Error(w, "keys not initialized", http.StatusInternalServerError)
		return
	}

	n := publicKey.N.Bytes()
	e := publicKey.E

	jwk := JWK{
		Kty: "RSA",
		Use: "sig",
		Kid: keyID,
		N:   fmt.Sprintf("%x", n),
		E:   fmt.Sprintf("%x", e),
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(JWKSResponse{Keys: []JWK{jwk}})
}