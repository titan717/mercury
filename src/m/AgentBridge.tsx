/**
 * "Connect your bridge": the ai.secrets bridge runs on the person's own machine (127.0.0.1 with a
 * Bearer token), so a hosted Mercury can only reach it when they point this browser at it.
 * URL and token are kept in this browser only and go nowhere but the bridge.
 */
import { useEffect, useId, useState } from "react";
import { Check, Copy, Plug, Unplug } from "lucide-react";
import { DEFAULT_BRIDGE_URL, startCommands, statusCopy, useBridge, type BridgeStatus } from "../lib/ai/connection";
import { toast } from "../stores/toast";
import { Btn, Dialog } from "./kit";
import "./agents.css";

const origin = () => window.location.origin;

/** Re-check a saved bridge once when /ai opens, so the status is current rather than remembered. */
export function useBridgeAutoTest() {
  useEffect(() => {
    const { url, token, test } = useBridge.getState();
    if (url && token) void test();
  }, []);
}

export function BridgeDot({ status }: { status: BridgeStatus }) {
  const tone = statusCopy(status, origin()).tone;
  return <span className="br-dot" data-tone={tone} data-busy={status === "testing" || undefined} aria-hidden />;
}

/** Header chip: shows the live status and opens the connect dialog. */
export function BridgeChip({ onOpen }: { onOpen: () => void }) {
  const status = useBridge((s) => s.status);
  const c = statusCopy(status, origin());
  return (
    <button type="button" className="br-chip" onClick={onOpen} aria-label={`Bridge: ${c.label}. Open bridge settings`} title={c.title}>
      <BridgeDot status={status} />
      <span>{status === "connected" ? "Bridge" : c.label}</span>
    </button>
  );
}

export function BridgeDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="Connect your bridge" onClose={onClose} width={620} foot={<Btn tone="ghost" onClick={onClose}>Close</Btn>}>
      <BridgePanel />
    </Dialog>
  );
}

export function BridgePanel() {
  const b = useBridge();
  const [url, setUrl] = useState(b.url || DEFAULT_BRIDGE_URL);
  const [token, setToken] = useState(b.token);
  const [tab, setTab] = useState<"local" | "docker" | "vps">("local");
  const [copied, setCopied] = useState<string | null>(null);
  const ids = useId();
  const c = statusCopy(b.status, origin());
  const cmds = startCommands(origin());
  const cmd = cmds.find((x) => x.id === tab) ?? cmds[0];
  const testing = b.status === "testing";
  const dirty = url.trim() !== b.url || token.trim() !== b.token;

  const test = () => {
    if (!token.trim()) {
      toast.error("Paste the bridge token first. secrets-ai auth token prints it.");
      return;
    }
    void b.test(url, token);
  };

  const copy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      window.setTimeout(() => setCopied((v) => (v === id ? null : v)), 1600);
    } catch {
      toast.error("Couldn't copy. Select the command and copy it by hand.");
    }
  };

  return (
    <div className="br-panel">
      <p className="br-lede">
        The bridge runs coding agents on your machine. Mercury talks to it straight from this browser, so it has to know where the bridge is and allow this site.
      </p>

      <div className="br-status" data-tone={c.tone} role="status" aria-live="polite">
        <BridgeDot status={b.status} />
        <div className="br-status-main">
          <b>{c.title}</b>
          <span>{c.next}</span>
          {b.detail && b.status !== "connected" && <span className="m-mono br-detail">{b.detail}</span>}
          {b.status === "connected" && b.info && (
            <span className="m-mono br-detail">
              ai.secrets {b.info.version} · {b.info.provider} · {b.info.model}
              {b.info.opencode.running ? " · opencode running" : ""}
            </span>
          )}
        </div>
        <span className="br-badge m-mono">{c.label}</span>
      </div>

      <form
        className="br-form"
        onSubmit={(e) => {
          e.preventDefault();
          test();
        }}
      >
        <label className="m-field">
          <span>Bridge address</span>
          <input className="m-input m-mono" id={`${ids}-url`} value={url} onChange={(e) => setUrl(e.target.value)} inputMode="url" autoComplete="off" spellCheck={false} placeholder={DEFAULT_BRIDGE_URL} />
        </label>
        <label className="m-field">
          <span>Bridge token</span>
          <input className="m-input m-mono" type="password" value={token} onChange={(e) => setToken(e.target.value)} autoComplete="off" spellCheck={false} placeholder="sai_..." aria-describedby={`${ids}-tok`} />
          <span className="hint" id={`${ids}-tok`}>
            Stays in this browser. It is sent only to the bridge address above, never to Mercury.
          </span>
        </label>
        <div className="br-actions">
          <Btn type="submit" tone={b.status === "connected" && !dirty ? "secondary" : "primary"} busy={testing}>
            <Plug /> {testing ? "Testing" : "Test connection"}
          </Btn>
          {(b.url || b.token) && (
            <Btn
              tone="ghost"
              onClick={() => {
                b.disconnect();
                setToken("");
              }}
            >
              <Unplug /> Disconnect
            </Btn>
          )}
        </div>
      </form>

      <section className="br-cmds" aria-labelledby={`${ids}-cmds`}>
        <h3 id={`${ids}-cmds`}>Start the bridge</h3>
        <div className="seg" role="tablist" aria-label="Where the bridge runs">
          {cmds.map((x) => (
            <button key={x.id} type="button" role="tab" id={`${ids}-tab-${x.id}`} aria-selected={tab === x.id} aria-controls={`${ids}-pane`} aria-pressed={tab === x.id} onClick={() => setTab(x.id)}>
              {x.label}
            </button>
          ))}
        </div>
        <div role="tabpanel" id={`${ids}-pane`} aria-labelledby={`${ids}-tab-${cmd.id}`}>
          <p className="br-note">{cmd.note}</p>
          <div className="br-code">
            <pre className="m-mono" tabIndex={0} aria-label={`${cmd.label} start commands`}>{cmd.code}</pre>
            <Btn tone="ghost" className="br-copy" onClick={() => void copy(cmd.id, cmd.code)} aria-label={`Copy ${cmd.label} commands`}>
              {copied === cmd.id ? <Check /> : <Copy />} {copied === cmd.id ? "Copied" : "Copy"}
            </Btn>
          </div>
        </div>
      </section>
    </div>
  );
}
