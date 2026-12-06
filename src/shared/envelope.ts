/**
 * Message envelope — the ONLY shape messages travel in (DB, REST, WebSocket).
 *
 * `ciphertext` holds JSON. For DMs and groups where every member has a key it is an
 * end-to-end encrypted envelope (kind "e2e", see src/lib/e2e.ts); otherwise plain JSON.
 * Nothing outside this module and e2e.ts may read or write `ciphertext` directly.
 */
export interface MessageEnvelope {
  id: string;
  conversation_id: string;
  sender_id: string;
  device_id: string;
  ciphertext: string;
  nonce: string | null;
  created_at: string; // ISO 8601
  client_msg_id: string;
}

/** Decrypted message payload. */
export interface MessageBody {
  text?: string;
  reply_to?: string | null; // message id
  attachments?: Attachment[];
  kind?: "text" | "system" | "e2e";
  /** kind "e2e": user ids mentioned, so the server can notify without reading the text. */
  mentions?: string[];
  /** Client only: set when an encrypted body can't be shown (yet). */
  locked?: "opening" | "locked" | "unreadable";
}

export interface Attachment {
  id: string;
  url: string; // relative to API base, e.g. /v1/attachments/:id
  mime: string;
  width?: number;
  height?: number;
  size: number;
  name?: string;
}

export function sealBody(body: MessageBody): { ciphertext: string; nonce: string | null } {
  return { ciphertext: JSON.stringify(body), nonce: null };
}

type Opener = (ciphertext: string, senderId: string | undefined) => MessageBody;
let opener: Opener | null = null;

/** Installed by the E2E module so openBody can return decrypted bodies synchronously. */
export function setOpener(fn: Opener) {
  opener = fn;
}

export function isEncrypted(env: Pick<MessageEnvelope, "ciphertext">): boolean {
  return env.ciphertext.startsWith('{"kind":"e2e"');
}

export function openBody(env: Pick<MessageEnvelope, "ciphertext" | "nonce"> & { sender_id?: string }): MessageBody {
  if (isEncrypted(env)) return opener ? opener(env.ciphertext, env.sender_id) : { kind: "e2e", locked: "locked" };
  try {
    return JSON.parse(env.ciphertext) as MessageBody;
  } catch {
    return { text: env.ciphertext };
  }
}
