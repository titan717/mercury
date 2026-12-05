/**
 * Approval card for a paused tool call: says exactly what the agent wants to do (tool, target,
 * working directory, diff or preview) and offers Deny, Allow for this session, Allow once.
 */
import { useId, useMemo, useState } from "react";
import { Check, ChevronRight, ShieldAlert, X } from "lucide-react";
import { describePermission, diffStats } from "../lib/ai/permission";
import { Btn } from "./kit";
import "./agents.css";

export type ApprovalDecision = "allow" | "deny" | "allow_session";

export function ApprovalCard({ name, args, onDecide }: { name: string; args: unknown; onDecide: (d: ApprovalDecision) => Promise<void> }) {
  const v = useMemo(() => describePermission(name, args), [name, args]);
  const [busy, setBusy] = useState<ApprovalDecision | null>(null);
  const [details, setDetails] = useState(false);
  const stats = v.diff ? diffStats(v.diff) : null;
  const decide = (d: ApprovalDecision) => {
    setBusy(d);
    onDecide(d).finally(() => setBusy(null));
  };
  const titleId = useId();

  return (
    <div className="ap-card" role="group" aria-labelledby={titleId}>
      <div className="ap-head">
        <ShieldAlert size={15} aria-hidden />
        <b id={titleId} role="status" aria-live="polite">
          The agent wants to {v.title.charAt(0).toLowerCase() + v.title.slice(1)}
        </b>
        <span className="m-mono ap-tool">{v.tool}</span>
      </div>
      {v.target && (
        <dl className="ap-target">
          <dt>{v.targetLabel ?? "Target"}</dt>
          <dd className="m-mono">{v.target}</dd>
          {v.cwd && (
            <>
              <dt>In</dt>
              <dd className="m-mono">{v.cwd}</dd>
            </>
          )}
        </dl>
      )}
      {v.diff && v.diff.length > 0 && (
        <div className="ap-diff" aria-label="Proposed change">
          {stats && (
            <div className="ap-diff-stats m-mono">
              <span className="add">+{stats.add}</span> <span className="del">−{stats.del}</span>
            </div>
          )}
          <pre className="m-mono" tabIndex={0}>
            {v.diff.map((l, i) => (
              <span key={i} className="ap-line" data-kind={l.kind}>
                <span className="ap-sign" aria-hidden>{l.kind === "add" ? "+" : l.kind === "del" ? "−" : " "}</span>
                <span className="sr-only">{l.kind === "add" ? "added: " : l.kind === "del" ? "removed: " : ""}</span>
                {l.text}
                {"\n"}
              </span>
            ))}
          </pre>
        </div>
      )}
      {!v.diff?.length && v.preview && (
        <pre className="ap-preview m-mono" tabIndex={0}>
          {v.preview}
        </pre>
      )}
      <p className="ap-risk">This step {v.risk}.</p>
      <button type="button" className="ap-more" aria-expanded={details} onClick={() => setDetails((d) => !d)}>
        <ChevronRight size={13} style={{ transform: details ? "rotate(90deg)" : undefined }} aria-hidden />
        {details ? "Hide details" : "Show details"}
      </button>
      {details && <pre className="ap-raw m-mono">{JSON.stringify(v.raw, null, 2)}</pre>}
      <div className="ap-actions">
        <Btn tone="ghost" onClick={() => decide("deny")} busy={busy === "deny"} disabled={!!busy}>
          <X /> Deny
        </Btn>
        <span className="ap-gap" />
        <Btn tone="secondary" onClick={() => decide("allow_session")} busy={busy === "allow_session"} disabled={!!busy} title={`Approve ${v.tool} in this chat without asking again`}>
          Allow for this session
        </Btn>
        <Btn tone="primary" onClick={() => decide("allow")} busy={busy === "allow"} disabled={!!busy}>
          <Check /> Allow once
        </Btn>
      </div>
    </div>
  );
}
