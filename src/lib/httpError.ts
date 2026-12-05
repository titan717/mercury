/** One error type for REST failures, shared by the real client and the mock API. */
export class HttpError extends Error {
  status: number;
  code: string;
  /** Seconds to wait before retrying (from Retry-After on 429). */
  retryAfter?: number;
  constructor(status: number, code: string, message: string, retryAfter?: number) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}
