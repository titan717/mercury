/** leo, Mercury's assistant. Data model for chats, runs and agents (AI source-of-truth PDF). */

export type StepKind = "plan" | "code" | "search" | "read" | "think";

export interface Step {
  id: string;
  kind: StepKind;
  label: string;
  /** Command / output shown when the step row is expanded. */
  detail?: string;
  done: boolean;
}

export interface Question {
  q: string;
  options: string[];
}

export interface QuestionSet {
  items: Question[];
  /** One entry per question; null = skipped. Present once the sheet is submitted. */
  answers?: (string | null)[];
  state: "asking" | "answered" | "skipped";
  /** Steps before this index ran before the questions were asked. */
  at?: number;
}

export interface Attachment {
  id: string;
  name: string;
  kind: "image" | "file";
  size: number;
}

export interface UserMsg {
  id: string;
  role: "user";
  text: string;
  attachments?: Attachment[];
  createdAt: number;
}

export interface AssistantMsg {
  id: string;
  role: "assistant";
  /** Short "Thinking" / pre-question steps run before the questions sheet. */
  steps: Step[];
  questions?: QuestionSet;
  answer: string;
  /** How many characters of `answer` have streamed in. */
  streamed: number;
  status: "thinking" | "asking" | "working" | "streaming" | "done" | "stopped";
  startedAt: number;
  endedAt?: number;
  feedback?: "up" | "down";
}

export type Msg = UserMsg | AssistantMsg;

export interface Chat {
  id: string;
  title: string;
  agentId?: string;
  pinned?: boolean;
  createdAt: number;
  updatedAt: number;
  messages: Msg[];
}

export interface Agent {
  id: string;
  name: string;
  description: string;
  /** Hue for the pixel avatar and the header dot. */
  hue: number;
  mine?: boolean;
  instructions?: string;
}
