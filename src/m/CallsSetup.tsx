/**
 * Calls readiness: is the call service set up, can this browser use the mic and camera,
 * and which devices should calls use.
 */
import { useId } from "react";
import { Camera, Mic, RefreshCw, Volume2 } from "lucide-react";
import { browserFamily, reEnableSteps, useDevicePrefs, useMediaDevices, type DeviceOption, type MediaKind, type MediaPermission } from "../lib/voice/devices";
import { useVoiceStatus, voiceCopy } from "../lib/voice/status";
import { Btn, Ib } from "./kit";
import "./agents.css";

const PERM_LABEL: Record<MediaPermission, string> = {
  unknown: "Not checked yet",
  prompt: "Not allowed yet",
  granted: "Allowed",
  denied: "Blocked",
  none: "No device found",
  in_use: "In use by another app",
  unsupported: "Not supported here",
};

const PERM_TONE: Record<MediaPermission, "ok" | "warn" | "bad" | "idle"> = {
  unknown: "idle",
  prompt: "idle",
  granted: "ok",
  denied: "bad",
  none: "warn",
  in_use: "warn",
  unsupported: "bad",
};

export function CallsSetup() {
  const { status, check } = useVoiceStatus();
  const vc = voiceCopy(status);
  const md = useMediaDevices();
  const prefs = useDevicePrefs();
  const family = browserFamily(navigator.userAgent);

  return (
    <section className="cs-setup" aria-label="Call setup">
      <div className="br-status" data-tone={vc.tone} role="status" aria-live="polite">
        <span className="br-dot" data-tone={vc.tone} data-busy={status.state === "checking" || undefined} aria-hidden />
        <div className="br-status-main">
          <b>{vc.title}</b>
          <span>{vc.next}</span>
          {status.version && <span className="m-mono br-detail">voice.secretsapi {status.version}</span>}
        </div>
        {status.state !== "demo" && (
          <Ib label="Check again" onClick={() => void check()} disabled={status.state === "checking"}>
            <RefreshCw />
          </Ib>
        )}
      </div>

      <div className="set-card cs-devices">
        <DeviceRow kind="mic" icon={<Mic size={16} />} title="Microphone" perm={md.perm.mic} options={md.devices.mic} value={prefs.mic} onPick={(mic) => prefs.set({ mic })} asking={md.asking === "mic"} onAsk={() => void md.request("mic")} family={family} />
        <DeviceRow kind="camera" icon={<Camera size={16} />} title="Camera" perm={md.perm.camera} options={md.devices.camera} value={prefs.camera} onPick={(camera) => prefs.set({ camera })} asking={md.asking === "camera"} onAsk={() => void md.request("camera")} family={family} />
        {md.devices.speaker.length > 0 && md.perm.mic === "granted" && (
          <div className="set-row cs-row">
            <Volume2 size={16} aria-hidden className="cs-ico" />
            <div className="row-main">
              <b>Speaker</b>
              <span>Where call audio plays.</span>
            </div>
            <DevicePicker label="Speaker" options={md.devices.speaker} value={prefs.speaker} onPick={(speaker) => prefs.set({ speaker })} />
          </div>
        )}
      </div>
    </section>
  );
}

function DeviceRow({
  kind,
  icon,
  title,
  perm,
  options,
  value,
  onPick,
  asking,
  onAsk,
  family,
}: {
  kind: MediaKind;
  icon: React.ReactNode;
  title: string;
  perm: MediaPermission;
  options: DeviceOption[];
  value: string;
  onPick: (id: string) => void;
  asking: boolean;
  onAsk: () => void;
  family: ReturnType<typeof browserFamily>;
}) {
  const stepsId = useId();
  const tone = PERM_TONE[perm];
  const sub =
    perm === "granted"
      ? `${options.length} found. Calls use the one you pick.`
      : perm === "denied"
        ? `The browser is blocking the ${kind === "mic" ? "microphone" : "camera"} for this site.`
        : perm === "none"
          ? `Plug in a ${kind === "mic" ? "microphone" : "camera"}. Mercury picks it up straight away.`
          : perm === "in_use"
            ? "Close the other app using it, then check again."
            : perm === "unsupported"
              ? "This browser can't share media from this page. Use a current browser over https."
              : `The browser asks the first time you use it. You can allow it now.`;
  return (
    <div className="set-row cs-row" data-tone={tone}>
      <span className="cs-ico" aria-hidden>{icon}</span>
      <div className="row-main">
        <b>
          {title} <span className="cs-perm m-mono" data-tone={tone}>{PERM_LABEL[perm]}</span>
        </b>
        <span>{sub}</span>
        {perm === "denied" && (
          <ol className="cs-steps" id={stepsId} aria-label={`How to allow the ${title.toLowerCase()}`}>
            {reEnableSteps(family, kind).map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        )}
      </div>
      {perm === "granted" && options.length > 0 ? (
        <DevicePicker label={title} options={options} value={value} onPick={onPick} />
      ) : perm === "prompt" || perm === "unknown" || perm === "in_use" ? (
        <Btn onClick={onAsk} busy={asking}>
          {asking ? "Waiting for the browser" : perm === "in_use" ? "Check again" : `Allow ${kind === "mic" ? "microphone" : "camera"}`}
        </Btn>
      ) : perm === "denied" ? (
        <Btn tone="ghost" onClick={onAsk} busy={asking} aria-describedby={stepsId}>
          Try again
        </Btn>
      ) : null}
    </div>
  );
}

function DevicePicker({ label, options, value, onPick }: { label: string; options: DeviceOption[]; value: string; onPick: (id: string) => void }) {
  const current = options.some((o) => o.id === value) ? value : "";
  return (
    <select className="m-input cs-select" aria-label={`${label} for calls`} value={current} onChange={(e) => onPick(e.target.value)}>
      <option value="">System default</option>
      {options.map((o) => (
        <option key={o.id} value={o.id}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
