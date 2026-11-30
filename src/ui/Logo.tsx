import { Mascot, type MascotState } from "./Mascot";
export function LogoMark({ size = 28 }: { size?: number }) {
  return <img src="/logo-mark.webp" width={size} height={size} alt="" className="logo-mark" draggable={false} />;
}
export function Wordmark({ size = 28 }: { size?: number }) {
  return (
    <span className="wordmark" aria-label="Secrets">
      <LogoMark size={size} />
      <span className="wordmark-text">SECRETS</span>
    </span>
  );
}
/** Legacy name for the mascot; `float` keeps it idling. */
export function Ghost({ size = 120, className = "", float, state }: { size?: number; className?: string; float?: boolean; state?: MascotState }) {
  return <Mascot size={size} className={className} state={state ?? (float ? "idle" : "idle")} />;
}
