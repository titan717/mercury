import { Check } from "lucide-react";

/** Blue verified seal shared by Mercury people and profile surfaces. */
export function VerifiedBadge() {
  return (
    <span className="mercury-verified" role="img" aria-label="Verified">
      <Check size={11} strokeWidth={3.5} aria-hidden />
    </span>
  );
}
