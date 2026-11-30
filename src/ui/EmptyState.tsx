import type { ReactNode } from "react";
import { Mascot, type MascotState } from "./Mascot";

/** Empty / error state with a mascot reaction (peek, wave, sleep, think...). */
export function EmptyState({
  title,
  body,
  action,
  art,
  compact,
  mood = "idle",
}: {
  title: string;
  body?: ReactNode;
  action?: ReactNode;
  art?: ReactNode;
  compact?: boolean;
  mood?: MascotState;
}) {
  return (
    <div className={`empty ${compact ? "empty-compact" : ""}`}>
      {art ?? <Mascot size={compact ? 84 : 132} state={mood} />}
      <h3>{title}</h3>
      {body && <p className="muted">{body}</p>}
      {action}
    </div>
  );
}
