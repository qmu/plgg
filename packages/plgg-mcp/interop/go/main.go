// This fixture ports corpd's business_mcp_http.go wire behavior. It exercises
// transport and result pins without the business grant and receipt machinery.
package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
	"time"
)

const (
	version  = "2025-06-18"
	toolName = "read"
)

type client struct {
	http     *http.Client
	endpoint string
	media    string
	session  string
	sequence int
}

func (c *client) request(ctx context.Context, method string, params json.RawMessage, notification bool) (json.RawMessage, error) {
	c.sequence++
	message := struct {
		JSONRPC string          `json:"jsonrpc"`
		ID      int             `json:"id,omitempty"`
		Method  string          `json:"method"`
		Params  json.RawMessage `json:"params"`
	}{JSONRPC: "2.0", Method: method, Params: params}
	if !notification {
		message.ID = c.sequence
	}
	body, err := json.Marshal(message)
	if err != nil || len(body) > 65536 {
		return nil, errors.New("invalid or oversized request")
	}
	request, err := http.NewRequestWithContext(ctx, http.MethodPost, c.endpoint, bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	request.Header.Set("Authorization", "Bearer loopback-fixture")
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("Accept", "application/json, text/event-stream")
	request.Header.Set("MCP-Protocol-Version", version)
	if c.session != "" {
		request.Header.Set("Mcp-Session-Id", c.session)
	}
	response, err := c.http.Do(request)
	if err != nil {
		return nil, err
	}
	defer response.Body.Close()
	if response.StatusCode < 200 || response.StatusCode >= 300 {
		return nil, fmt.Errorf("HTTP status %d", response.StatusCode)
	}
	if method == "initialize" {
		c.session = response.Header.Get("Mcp-Session-Id")
		if len(c.session) > 256 || strings.ContainsAny(c.session, "\r\n\x00") {
			return nil, errors.New("invalid legacy session ID")
		}
	}
	const responseLimit = 131072
	raw, err := io.ReadAll(io.LimitReader(response.Body, responseLimit+1))
	if err != nil {
		return nil, err
	}
	if len(raw) > responseLimit {
		return nil, errors.New("oversized response")
	}
	if notification {
		if response.StatusCode != http.StatusAccepted || len(raw) != 0 {
			return nil, errors.New("expected empty HTTP 202 for initialized notification")
		}
		return nil, nil
	}
	media := strings.TrimSpace(strings.SplitN(response.Header.Get("Content-Type"), ";", 2)[0])
	if media != c.media {
		return nil, fmt.Errorf("expected %s, got %q", c.media, media)
	}
	frames := [][]byte{raw}
	if media == "text/event-stream" {
		frames = sseFrames(raw)
	}
	return matchingResult(frames, c.sequence)
}

func sseFrames(raw []byte) [][]byte {
	var frames [][]byte
	var data []string
	for _, line := range strings.Split(strings.ReplaceAll(string(raw), "\r\n", "\n"), "\n") {
		if line == "" && len(data) > 0 {
			frames = append(frames, []byte(strings.Join(data, "\n")))
			data = nil
		}
		if field, found := strings.CutPrefix(line, "data:"); found {
			data = append(data, strings.TrimPrefix(field, " "))
		}
	}
	if len(data) > 0 {
		frames = append(frames, []byte(strings.Join(data, "\n")))
	}
	return frames
}

func matchingResult(frames [][]byte, sequence int) (json.RawMessage, error) {
	var result json.RawMessage
	for _, frame := range frames {
		var response struct {
			JSONRPC string          `json:"jsonrpc"`
			ID      json.RawMessage `json:"id"`
			Result  json.RawMessage `json:"result"`
			Error   json.RawMessage `json:"error"`
		}
		if err := json.Unmarshal(frame, &response); err != nil {
			return nil, err
		}
		if len(response.ID) == 0 {
			continue
		}
		var id int
		if err := json.Unmarshal(response.ID, &id); err != nil || id != sequence ||
			response.JSONRPC != "2.0" || len(response.Error) > 0 ||
			len(response.Result) == 0 || string(response.Result) == "null" || result != nil {
			return nil, fmt.Errorf("invalid or duplicate reply for request %d: %s", sequence, frame)
		}
		result = response.Result
	}
	if result == nil {
		return nil, fmt.Errorf("missing reply for request %d", sequence)
	}
	return result, nil
}

func (c *client) initialize(ctx context.Context) error {
	raw, err := c.request(ctx, "initialize", json.RawMessage(
		`{"protocolVersion":"`+version+`","capabilities":{},"clientInfo":{"name":"corpd","version":"1"}}`,
	), false)
	if err != nil {
		return err
	}
	var result struct {
		ProtocolVersion string `json:"protocolVersion"`
		Capabilities    struct {
			Tools json.RawMessage `json:"tools"`
		} `json:"capabilities"`
	}
	if err := json.Unmarshal(raw, &result); err != nil {
		return err
	}
	if result.ProtocolVersion != version || len(result.Capabilities.Tools) == 0 {
		return errors.New("expected exact June version and tools capability")
	}
	_, err = c.request(ctx, "notifications/initialized", json.RawMessage(`{}`), true)
	return err
}

func (c *client) verifyTool(ctx context.Context) error {
	raw, err := c.request(ctx, "tools/list", json.RawMessage(`{}`), false)
	if err != nil {
		return err
	}
	var result struct {
		Tools []struct {
			Name        string          `json:"name"`
			InputSchema json.RawMessage `json:"inputSchema"`
			Annotations struct {
				ReadOnly bool `json:"readOnlyHint"`
			} `json:"annotations"`
		} `json:"tools"`
		NextCursor string `json:"nextCursor"`
	}
	if err := json.Unmarshal(raw, &result); err != nil {
		return err
	}
	if result.NextCursor != "" || len(result.Tools) > 256 {
		return errors.New("expected a single page of at most 256 tools")
	}
	found := false
	for _, tool := range result.Tools {
		if tool.Name == toolName {
			if found || len(tool.InputSchema) == 0 || !tool.Annotations.ReadOnly {
				return errors.New("expected one read tool with inputSchema and readOnlyHint")
			}
			found = true
		}
	}
	if !found {
		return errors.New("read tool missing")
	}
	return nil
}

func (c *client) call(ctx context.Context) error {
	raw, err := c.request(ctx, "tools/call", json.RawMessage(
		`{"name":"`+toolName+`","arguments":{"key":"one"}}`,
	), false)
	if err != nil {
		return err
	}
	var result struct {
		IsError           bool                       `json:"isError"`
		StructuredContent map[string]json.RawMessage `json:"structuredContent"`
	}
	if err := json.Unmarshal(raw, &result); err != nil {
		return err
	}
	if result.IsError {
		return errors.New("tool returned isError")
	}
	for key, pin := range map[string]string{"recordId": "7", "key": `"one"`, "revision": `"` + version + `"`} {
		if actual := string(result.StructuredContent[key]); actual != pin {
			return fmt.Errorf("pin /structuredContent/%s: want %s, got %s", key, pin, actual)
		}
	}
	return nil
}

func exercise(endpoint, media string) error {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	c := client{
		http: &http.Client{
			CheckRedirect: func(*http.Request, []*http.Request) error {
				return http.ErrUseLastResponse
			},
		},
		endpoint: endpoint,
		media:    media,
	}
	if err := c.initialize(ctx); err != nil {
		return fmt.Errorf("initialize: %w", err)
	}
	if err := c.verifyTool(ctx); err != nil {
		return fmt.Errorf("tools/list: %w", err)
	}
	if err := c.call(ctx); err != nil {
		return fmt.Errorf("tools/call: %w", err)
	}
	return nil
}

func main() {
	if len(os.Args) != 3 || (os.Args[2] != "application/json" && os.Args[2] != "text/event-stream") {
		fmt.Fprintln(os.Stderr, "usage: fixture ENDPOINT application/json|text/event-stream")
		os.Exit(2)
	}
	if err := exercise(os.Args[1], os.Args[2]); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
