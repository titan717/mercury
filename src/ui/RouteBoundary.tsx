import { Component, type ErrorInfo, type ReactNode } from "react";

/**
 * One boundary per screen. A crash in Docks never takes down the sidebar or the open chat.
 * A failed chunk load (a new deploy replaced old files) reloads once, which is what people expect.
 */
const RELOAD_KEY = "mx.chunk-reload";

function isChunkError(e: unknown) {
  const m = e instanceof Error ? `${e.name} ${e.message}` : String(e);
  return /dynamically imported module|Loading chunk|Importing a module script failed|ChunkLoadError|error loading dynamically/i.test(m);
}

type Props = { children: ReactNode; label?: string };
type State = { error: Error | null };

export class RouteBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (isChunkError(error)) {
      try {
        const last = Number(sessionStorage.getItem(RELOAD_KEY) || 0);
        if (Date.now() - last > 30_000) {
          sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
          window.location.reload();
          return;
        }
      } catch {
        /* storage blocked: show the card instead */
      }
    }
    console.error("[route]", error, info.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const chunk = isChunkError(error);
    return (
      <div className="m-page vx-page route-error" role="alert">
        <div className="route-error-card">
          <span className="route-error-glyph" aria-hidden>
            <svg width="44" height="44" viewBox="0 0 16 16" shapeRendering="crispEdges">
              <rect x="3" y="3" width="10" height="10" fill="currentColor" opacity=".16" />
              <rect x="5" y="6" width="2" height="2" fill="currentColor" />
              <rect x="9" y="6" width="2" height="2" fill="currentColor" />
              <rect x="5" y="10" width="6" height="1" fill="currentColor" />
              <rect x="4" y="11" width="1" height="1" fill="currentColor" />
              <rect x="11" y="11" width="1" height="1" fill="currentColor" />
            </svg>
          </span>
          <h2>{chunk ? "Mercury just updated" : "This screen tripped over itself"}</h2>
          <p>
            {chunk
              ? "A newer version is live. Reload to pick it up — your messages are safe."
              : "Everything else still works. Try again, or head home while we sort this one out."}
          </p>
          <div className="route-error-actions">
            <button
              type="button"
              className="m-btn m-btn-primary"
              onClick={() => (chunk ? window.location.reload() : this.setState({ error: null }))}
            >
              {chunk ? "Reload" : "Try again"}
            </button>
            <a className="m-btn m-btn-secondary" href="/home">
              Go home
            </a>
          </div>
          {!chunk && <code className="route-error-detail">{error.message.slice(0, 160)}</code>}
        </div>
      </div>
    );
  }
}
