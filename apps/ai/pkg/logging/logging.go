// Package logging provides structured JSON logging with automatic secret redaction
// for the Mercury AI bridge. All log output goes to stderr as newline-delimited JSON.
package logging

import (
	"encoding/json"
	"fmt"
	"io"
	"os"
	"strings"
	"sync"
	"time"
)

// Level represents log severity.
type Level string

const (
	LevelDebug Level = "debug"
	LevelInfo  Level = "info"
	LevelWarn  Level = "warn"
	LevelError Level = "error"
)

// Logger writes structured JSON logs with secret redaction.
type Logger struct {
	mu      sync.Mutex
	out     io.Writer
	level   Level
	secrets []string
	fields  map[string]interface{}
}

var defaultLogger *Logger

func init() {
	defaultLogger = New(os.Stderr, LevelInfo)
}

// New creates a logger writing JSON lines to out at the given minimum level.
func New(out io.Writer, level Level) *Logger {
	return &Logger{
		out:    out,
		level:  level,
		fields: make(map[string]interface{}),
	}
}

// Default returns the package-level logger.
func Default() *Logger { return defaultLogger }

// AddSecret registers a string that will be replaced with "***" in all log output.
func (l *Logger) AddSecret(s string) {
	if s == "" {
		return
	}
	l.mu.Lock()
	defer l.mu.Unlock()
	l.secrets = append(l.secrets, s)
}

// WithField returns a new Logger that includes the given key-value pair in every entry.
func (l *Logger) WithField(key string, value interface{}) *Logger {
	l.mu.Lock()
	defer l.mu.Unlock()
	nl := &Logger{out: l.out, level: l.level, secrets: l.secrets, fields: make(map[string]interface{})}
	for k, v := range l.fields {
		nl.fields[k] = v
	}
	nl.fields[key] = value
	return nl
}

func (l *Logger) log(level Level, msg string, extra map[string]interface{}) {
	if !l.shouldLog(level) {
		return
	}
	entry := map[string]interface{}{
		"ts":    time.Now().UTC().Format(time.RFC3339Nano),
		"level": string(level),
		"msg":   msg,
	}
	l.mu.Lock()
	for k, v := range l.fields {
		entry[k] = v
	}
	for k, v := range extra {
		entry[k] = v
	}
	secrets := l.secrets
	l.mu.Unlock()

	raw, _ := json.Marshal(entry)
	line := string(raw)
	for _, s := range secrets {
		line = strings.ReplaceAll(line, s, "***")
	}
	l.mu.Lock()
	fmt.Fprintln(l.out, line)
	l.mu.Unlock()
}

func (l *Logger) shouldLog(level Level) bool {
	order := map[Level]int{LevelDebug: 0, LevelInfo: 1, LevelWarn: 2, LevelError: 3}
	return order[level] >= order[l.level]
}

// Debug logs at debug level.
func (l *Logger) Debug(msg string) { l.log(LevelDebug, msg, nil) }

// Info logs at info level.
func (l *Logger) Info(msg string) { l.log(LevelInfo, msg, nil) }

// Warn logs at warn level.
func (l *Logger) Warn(msg string) { l.log(LevelWarn, msg, nil) }

// Error logs at error level.
func (l *Logger) Error(msg string) { l.log(LevelError, msg, nil) }

// Errorf logs a formatted error.
func (l *Logger) Errorf(format string, args ...interface{}) {
	l.log(LevelError, fmt.Sprintf(format, args...), nil)
}

// Infof logs a formatted info message.
func (l *Logger) Infof(format string, args ...interface{}) {
	l.log(LevelInfo, fmt.Sprintf(format, args...), nil)
}

// WithError adds an error field and returns a new logger for chaining.
func (l *Logger) WithError(err error) *Logger {
	if err == nil {
		return l
	}
	return l.WithField("error", err.Error())
}

// Package-level convenience functions.

// AddSecret registers a secret on the default logger.
func AddSecret(s string) { defaultLogger.AddSecret(s) }

// Info logs at info level on the default logger.
func Info(msg string) { defaultLogger.Info(msg) }

// Warn logs at warn level on the default logger.
func Warn(msg string) { defaultLogger.Warn(msg) }

// Error logs at error level on the default logger.
func Error(msg string) { defaultLogger.Error(msg) }

// Debug logs at debug level on the default logger.
func Debug(msg string) { defaultLogger.Debug(msg) }

