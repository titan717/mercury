import type { ReactNode } from "react";
import { X } from "lucide-react";
import { useHint } from "./onboarding";

/**
 * A one-time tip. It never blocks: it sits in the flow, closes with one click, and
 * Settings > Preferences can bring every hint back.
 */
export function Hint({ id, children }: { id: string; children: ReactNode }) {
  const { show, dismiss } = useHint(id);
  if (!show) return null;
  return (
    <div className="m-hint" role="note">
      <p>{children}</p>
      <button type="button" className="ib" aria-label="Dismiss tip" title="Dismiss tip" onClick={dismiss}>
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  );
}
