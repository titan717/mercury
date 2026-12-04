// Package githubauth provides GitHub OAuth device flow for agentic tasks.
// Users connect their GitHub account so agents can clone, push, create PRs, etc.
// Tokens are stored encrypted at rest via the keystore package.
package githubauth

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

const (
	deviceCodeURL = "https://github.com/login/device/code"
	tokenURL      = "https://github.com/login/oauth/access_token"
	defaultScope  = "repo,read:user,user:email"
)

// DeviceCodeResponse is returned when initiating the device flow.
type DeviceCodeResponse struct {
	DeviceCode      string `json:"device_code"`
	UserCode        string `json:"user_code"`
	VerificationURI string `json:"verification_uri"`
	ExpiresIn       int    `json:"expires_in"`
	Interval        int    `json:"interval"`
}

// TokenResponse is returned when polling for the token.
type TokenResponse struct {
	AccessToken string `json:"access_token,omitempty"`
	TokenType   string `json:"token_type,omitempty"`
	Scope       string `json:"scope,omitempty"`
	Error       string `json:"error,omitempty"`
	ErrorDesc   string `json:"error_description,omitempty"`
	Interval    int    `json:"interval,omitempty"`
}

// ClientID is the GitHub OAuth App client ID. Set at startup from MERCURY_GITHUB_CLIENT_ID.
var ClientID string

// StartDeviceFlow initiates the GitHub device authorization flow.
func StartDeviceFlow(clientID string) (*DeviceCodeResponse, error) {
	if clientID == "" {
		return nil, fmt.Errorf("GitHub client ID not configured")
	}
	body := fmt.Sprintf(`{"client_id":"%s","scope":"%s"}`, clientID, defaultScope)
	req, err := http.NewRequest("POST", deviceCodeURL, strings.NewReader(body))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "application/json")

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("device code request failed: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		b, _ := io.ReadAll(resp.Body)
		return nil, fmt.Errorf("device code request returned %d: %s", resp.StatusCode, string(b))
	}

	var dcr DeviceCodeResponse
	if err := json.NewDecoder(resp.Body).Decode(&dcr); err != nil {
		return nil, fmt.Errorf("decode device code response: %w", err)
	}
	return &dcr, nil
}

// PollToken polls GitHub for the access token after the user authorizes.
// Returns the token or an error. Call with the interval from DeviceCodeResponse.
func PollToken(clientID, deviceCode string, interval int) (*TokenResponse, error) {
	if interval < 5 {
		interval = 5
	}
	payload := map[string]string{
		"client_id":   clientID,
		"device_code": deviceCode,
		"grant_type":  "urn:ietf:params:oauth:grant-type:device_code",
	}
	body, _ := json.Marshal(payload)

	for attempts := 0; attempts < 60; attempts++ {
		time.Sleep(time.Duration(interval) * time.Second)

		req, err := http.NewRequest("POST", tokenURL, bytes.NewReader(body))
		if err != nil {
			return nil, err
		}
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Accept", "application/json")

		resp, err := http.DefaultClient.Do(req)
		if err != nil {
			return nil, fmt.Errorf("token poll failed: %w", err)
		}

		var tr TokenResponse
		if err := json.NewDecoder(resp.Body).Decode(&tr); err != nil {
			resp.Body.Close()
			return nil, fmt.Errorf("decode token response: %w", err)
		}
		resp.Body.Close()

		switch tr.Error {
		case "":
			return &tr, nil
		case "authorization_pending":
			continue
		case "slow_down":
			if tr.Interval > 0 {
				interval = tr.Interval
			}
			interval++
			continue
		case "expired_token":
			return nil, fmt.Errorf("device code expired, please start again")
		case "access_denied":
			return nil, fmt.Errorf("user denied authorization")
		default:
			return nil, fmt.Errorf("github error: %s: %s", tr.Error, tr.ErrorDesc)
		}
	}
	return nil, fmt.Errorf("polling timed out")
}

