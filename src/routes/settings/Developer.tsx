import { useEffect, useState } from "react";
import { Server } from "lucide-react";
import { AI_URL, API_URL, ENV_URLS, ENV_USE_MOCKS, USE_MOCKS, VOICE_URL, applyDevSettings } from "../../config";
import { pingHealth } from "../../stores/server";
import { useSettings } from "../../stores/settings";
import { Group, PillButton, Screen, ScreenBody, ScreenHeader, SectionLabel, SwitchRow } from "../../ui";

type Probe = "checking" | "ok" | "down" | null;
const SERVICES = [
  { key: "api", label: "API", hint: "api.secrets: REST, WebSocket, uploads", live: API_URL },
  { key: "ai", label: "Grace AI", hint: "Grace on the API: POST /ai/v1/chat", live: AI_URL },
  { key: "voice", label: "Voice", hint: "voice.secretsapi: LiveKit rooms", live: VOICE_URL },
] as const;

/** Settings > Developer: demo mode and service URLs for this device. Changes reload the app. */
export function DeveloperScreen() {
  const stored = useSettings((s) => s.devUrls);
  const demoMode = useSettings((s) => s.demoMode);
  const [urls, setUrls] = useState(stored);
  const [probe, setProbe] = useState<Record<string, Probe>>({});

  const runProbes = () => {
    if (USE_MOCKS) return;
    for (const s of SERVICES) {
      setProbe((p) => ({ ...p, [s.key]: "checking" }));
      void pingHealth(s.live, 4000).then((r) => setProbe((p) => ({ ...p, [s.key]: r.ok ? "ok" : "down" })));
    }
  };
  useEffect(runProbes, []);

  const dirty = SERVICES.some((s) => (urls[s.key] ?? "").trim() !== (stored[s.key] ?? "").trim());
  const save = () => {
    const clean = { api: urls.api.trim(), ai: urls.ai.trim(), voice: urls.voice.trim() };
    useSettings.getState().set({ devUrls: clean });
    applyDevSettings({ devUrls: clean });
  };
  const setDemo = (v: boolean | null) => {
    useSettings.getState().set({ demoMode: v });
    applyDevSettings({ demoMode: v });
  };

  return (
    <Screen label="Developer">
      <ScreenHeader title="Developer" back="/settings" />
      <ScreenBody>
        <Group label="Mode">
          <SwitchRow
            icon={<Server />}
            title="Demo mode"
            sub={USE_MOCKS ? "Using the built-in demo data. Nothing leaves this device." : "Talking to the real Secrets services."}
            checked={USE_MOCKS}
            onChange={(v) => setDemo(v)}
          />
        </Group>
        <p className="dev-note">
          This build defaults to {ENV_USE_MOCKS ? "demo mode" : "the real services"}.
          {demoMode !== null && (
            <>
              {" "}
              <button type="button" className="dev-link" onClick={() => setDemo(null)}>
                Use the build default
              </button>
            </>
          )}
        </p>

        <SectionLabel>Service URLs</SectionLabel>
        <div className="bp-group" role="group" aria-label="Service URLs">
          {SERVICES.map((s) => (
            <div key={s.key}>
              <div className="dev-field">
                <label htmlFor={`dev-${s.key}`}>{s.label}</label>
                <input
                  id={`dev-${s.key}`}
                  inputMode="url"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder={ENV_URLS[s.key]}
                  value={urls[s.key]}
                  onChange={(e) => setUrls({ ...urls, [s.key]: e.target.value })}
                />
              </div>
              {!USE_MOCKS && (
                <div className="dev-status" aria-live="polite">
                  <span className={`dot ${probe[s.key] === "ok" ? "ok" : probe[s.key] === "down" ? "bad" : ""}`} aria-hidden />
                  {probe[s.key] === "ok" ? "Reachable" : probe[s.key] === "down" ? "Not reachable" : "Checking..."} · {s.hint}
                </div>
              )}
            </div>
          ))}
        </div>
        <p className="dev-note">Leave a field empty to use the build default shown in grey. Saving reloads the app.</p>
        <div className="dev-actions">
          <PillButton auto disabled={!dirty} onClick={save}>
            Save and reload
          </PillButton>
          {!USE_MOCKS && (
            <PillButton auto variant="ghost" onClick={runProbes}>
              Check again
            </PillButton>
          )}
        </div>
      </ScreenBody>
    </Screen>
  );
}
