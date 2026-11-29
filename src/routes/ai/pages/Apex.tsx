import { Check, Lock, Zap } from "lucide-react";
import { Button } from "../../../ui";
import { MODELS, modelDisplayName } from "../../../lib/ai/catalog";
import { ASSISTANT_NAME, useAiSettings } from "../../../lib/ai/settings";
import { toast } from "../../../stores/toast";
import { BrandIcon } from "../BrandIcon";
import { Card, PageShell } from "./Shell";

/** Apex plan page. Locked models in the Models sheet lead here (demo plan switch, no billing). */
export default function ApexPage() {
  const plan = useAiSettings((s) => s.plan);
  const set = useAiSettings((s) => s.set);
  const on = plan === "apex";
  return (
    <PageShell title="Apex">
      <Card className="g-apex">
        <Zap size={36} className="g-accent" aria-hidden />
        <h2 className="g-apex-title">{on ? "You're on Apex" : "Unlock every model with Apex"}</h2>
        <p className="g-muted">
          {on
            ? `Pick any model in the Models sheet. ${ASSISTANT_NAME} still uses Best unless you choose one.`
            : `Apex opens all ${MODELS.length} models, including Max models, plus longer ${ASSISTANT_NAME} sessions and more plugins.`}
        </p>
        <Button
          variant={on ? "secondary" : "primary"}
          onClick={() => {
            set({ plan: on ? "free" : "apex", ...(on ? { pick: null } : {}) });
            toast.success(on ? "Back on the Free plan" : "Apex is on. All models unlocked");
          }}
        >
          {on ? "Switch back to Free" : "Try Apex"}
        </Button>
        <p className="g-faint">Demo plan: nothing is charged.</p>
      </Card>
      <Card>
        <ul className="g-apex-list" aria-label="Models in Apex">
          {MODELS.map((m) => (
            <li key={m.id}>
              <span className="g-model-ico">
                <BrandIcon name={m.icon} size={18} mono />
              </span>
              <span className="grow">{modelDisplayName(m)}</span>
              {m.max && <span className="g-badge is-max">Max</span>}
              {on ? <Check size={16} className="g-accent" aria-label="Unlocked" /> : <Lock size={16} className="g-lock" aria-label="Locked" />}
            </li>
          ))}
        </ul>
      </Card>
    </PageShell>
  );
}
