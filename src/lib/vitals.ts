/**
 * Core Web Vitals (LCP, INP, CLS, FCP, TTFB) for real users. The library loads on idle so it
 * never competes with first paint; metrics are batched and sent once when the page is hidden.
 * Requests go without cookies, so they carry no identity.
 */
type M = { n: string; v: number; r: string };

export function reportWebVitals(endpoint = `${import.meta.env.VITE_API_URL ?? "/api"}/v1/vitals`) {
  if (typeof window === "undefined" || import.meta.env.MODE === "test") return;
  const queue: M[] = [];
  const flush = () => {
    if (!queue.length) return;
    const body = JSON.stringify({ m: queue.splice(0), p: location.pathname.replace(/[0-9a-f-]{16,}/gi, ":id") });
    try {
      void fetch(endpoint, { method: "POST", body, keepalive: true, credentials: "omit", headers: { "content-type": "application/json" } });
    } catch {
      /* best effort */
    }
  };
  const start = () =>
    import("web-vitals").then(({ onLCP, onINP, onCLS, onFCP, onTTFB }) => {
      const push = (m: { name: string; value: number; rating: string }) => {
        queue.push({ n: m.name, v: m.value, r: m.rating });
        if (import.meta.env.DEV) console.debug(`[vitals] ${m.name}`, Math.round(m.value), m.rating);
      };
      onLCP(push);
      onINP(push);
      onCLS(push);
      onFCP(push);
      onTTFB(push);
    });
  addEventListener("visibilitychange", () => document.visibilityState === "hidden" && flush());
  addEventListener("pagehide", flush);
  const ric = (window as any).requestIdleCallback as ((cb: () => void, o?: object) => void) | undefined;
  ric ? ric(start, { timeout: 4000 }) : setTimeout(start, 2000);
}
