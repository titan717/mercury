/** Ember ring loader (conic gradient masked to a ring). */
export function RingLoader({ size = 24, label = "Loading", className = "" }: { size?: number; label?: string; className?: string }) {
  return <span className={`ring-loader ${className}`} style={{ width: size, height: size }} role="status" aria-label={label} />;
}

/** Warm shimmer placeholder. */
export function Skeleton({ w = "100%", h = 14, r, className = "" }: { w?: number | string; h?: number | string; r?: number | string; className?: string }) {
  return <span className={`skeleton ${className}`} style={{ width: w, height: h, borderRadius: r, display: "block" }} aria-hidden />;
}

/** Typing indicator: the mascot's three square eyes. */
export function Typing({ label = "Typing" }: { label?: string }) {
  return (
    <span className="typing" role="status" aria-label={label}>
      <i />
      <i />
      <i />
    </span>
  );
}
