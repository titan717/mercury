import { CountBadge } from "../../ui";

/** Nav badge for notifications: a dot for anything unread, a number only for mentions. */
export function NavBadge({ count, mentions = 0 }: { count: number; mentions?: number }) {
  if (mentions > 0) return <CountBadge count={mentions} />;
  if (count > 0) return <span className="nav-dot unread-dot" aria-label={`${count} unread`} />;
  return null;
}
