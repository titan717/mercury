package scanner

// CompileSystemPrompt compiles the system prompt for a conversation.
func CompileSystemPrompt(convID, workspaceDir, appDataDir string) string {
	return "You are an AI coding assistant in the Mercury IDE."
}