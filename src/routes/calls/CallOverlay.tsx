import { lazy, Suspense } from "react";
import { createPortal } from "react-dom";
import { useCalls } from "../../stores/calls";
import { CallConnecting, IncomingCallHost } from "./CallRings";

// Load the call stage only once a call starts.
const CallStage = lazy(() => import("./CallStage").then((m) => ({ default: m.CallStage })));

/** Global call UI, mounted in App.tsx whenever signed in. */
export function CallOverlay() {
  const active = useCalls((s) => s.active);
  return (
    <>
      <IncomingCallHost />
      {active &&
        createPortal(
          <Suspense
            fallback={
              <div className="cs is-connecting" aria-busy="true">
                <div className="cs-center">
                  <CallConnecting />
                </div>
              </div>
            }
          >
            <CallStage key={active.id} />
          </Suspense>,
          document.body,
        )}
    </>
  );
}
