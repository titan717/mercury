import { useEffect, useRef, type ReactNode } from "react";
import { Px } from "../px";
import { Ib } from "../kit";

/**
 * Bottom sheet on phones, a small anchored card on wider screens.
 * Escape and a tap outside close it; focus returns to the chip that opened it.
 */
export function Sheet({
  title,
  onClose,
  children,
  foot,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  foot?: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener("keydown", onKey, true);
    requestAnimationFrame(() => {
      const first = ref.current?.querySelector<HTMLElement>("[data-autofocus], input, [aria-checked='true'], button:not(.d-sheet-x)");
      first?.focus();
    });
    return () => {
      document.removeEventListener("keydown", onKey, true);
      prev?.focus?.();
    };
  }, [onClose]);
  return (
    <div className="mx-layer d-sheet-layer" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} className="d-sheet" data-wide={wide || undefined} role="dialog" aria-modal="true" aria-label={title}>
        <span className="d-sheet-grip" aria-hidden />
        <div className="d-sheet-head">
          <h2>{title}</h2>
          <Ib label="Close" className="d-sheet-x" onClick={onClose}>
            <Px name="close" />
          </Ib>
        </div>
        <div className="d-sheet-body">{children}</div>
        {foot && <div className="d-sheet-foot">{foot}</div>}
      </div>
    </div>
  );
}

/** One row in a sheet you pick from. */
export function Choice({
  on,
  title,
  sub,
  onPick,
  icon,
  tone,
  trail,
}: {
  on: boolean;
  title: ReactNode;
  sub?: ReactNode;
  onPick: () => void;
  icon?: Parameters<typeof Px>[0]["name"];
  tone?: string;
  trail?: ReactNode;
}) {
  return (
    <button type="button" role="radio" aria-checked={on} className="d-choice" onClick={onPick}>
      {icon && (
        <span className="cube" data-tone={tone ?? "lilac"} aria-hidden>
          <Px name={icon} size={14} />
        </span>
      )}
      <span className="d-choice-copy">
        <span className="d-choice-title">{title}</span>
        {sub && <span className="d-choice-sub">{sub}</span>}
      </span>
      {trail}
      <span className="d-radio" aria-hidden>
        <Px name="check" size={10} />
      </span>
    </button>
  );
}
