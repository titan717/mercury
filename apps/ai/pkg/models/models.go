package models

// ConversationSummary represents a conversation summary.
type ConversationSummary struct {
	ID           string `json:"id"`
	Title        string `json:"title"`
	CreatedAt    string `json:"createdAt"`
	StepsCount   int    `json:"stepsCount"`
	IsRunning    bool   `json:"isRunning"`
	LastActivity string `json:"lastActivity"`
}

// ConversationListResponse represents a paginated conversation list.
type ConversationListResponse struct {
	Conversations []ConversationSummary `json:"conversations"`
	Total         int                   `json:"total"`
	Page          int                   `json:"page"`
	Limit         int                   `json:"limit"`
	HasMore       bool                  `json:"hasMore"`
}

// ChatMessage represents a chat message.
type ChatMessage struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

// ProjectSummary represents a project summary.
type ProjectSummary struct {
	Name     string `json:"name"`
	Path     string `json:"path"`
	IsCustom bool   `json:"isCustom,omitempty"`
}

// ProjectOpReq represents a project operation request.
type ProjectOpReq struct {
	Path string `json:"path"`
	Name string `json:"name,omitempty"`
}

// CreateProjectReq represents a create project request.
type CreateProjectReq struct {
	Name     string `json:"name"`
	Path     string `json:"path,omitempty"`
	Template string `json:"template,omitempty"`
}

// FsItemNode represents a file system item.
type FsItemNode struct {
	Name       string `json:"name"`
	Path       string `json:"path"`
	IsDir      bool   `json:"isDir"`
	Size       int64  `json:"size"`
	ModTime    int64  `json:"modTime"`
	Ext        string `json:"ext"`
	Hidden     bool   `json:"hidden"`
	Symlink    bool   `json:"symlink"`
	Mode       string `json:"mode"`
	ChildCount int    `json:"childCount"`
}

// FsBrowseResult represents a file system browse result.
type FsBrowseResult struct {
	CurrentPath string         `json:"currentPath"`
	ParentPath  string         `json:"parentPath"`
	HomePath    string         `json:"homePath"`
	Directories []ProjectSummary `json:"directories"`
	Items       []FsItemNode   `json:"items"`
}

// MkdirReq represents a mkdir request.
type MkdirReq struct {
	Path string `json:"path"`
}

// FileNode represents a file tree node.
type FileNode struct {
	Name     string     `json:"name"`
	Path     string     `json:"path"`
	IsDir    bool       `json:"isDir"`
	Size     int64      `json:"size"`
	Children []FileNode `json:"children,omitempty"`
}

// FileSaveReq represents a file save request.
type FileSaveReq struct {
	Path         string `json:"path"`
	Content      string `json:"content"`
	ExpectedHash string `json:"expectedHash,omitempty"`
	Force        bool   `json:"force,omitempty"`
}

// FilePatchReq represents a file patch request.
type FilePatchReq struct {
	Path  string `json:"path"`
	Patch string `json:"patch"`
}

// FileDeleteReq represents a file delete request.
type FileDeleteReq struct {
	Path string `json:"path"`
}

// FileRenameReq represents a file rename request.
type FileRenameReq struct {
	OldPath string `json:"oldPath"`
	NewPath string `json:"newPath"`
}

// FileCopyReq represents a file copy request.
type FileCopyReq struct {
	Source string `json:"source"`
	Dest   string `json:"dest"`
}

// FileCreateReq represents a file create request.
type FileCreateReq struct {
	Path    string `json:"path"`
	Content string `json:"content,omitempty"`
}