import { useState } from "react";
import { motion } from "framer-motion";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { spring, useMotionOK } from "../../../lib/motion";
import { Composer } from "../components/Composer";
import { NewChatButton, TopBar } from "../components/Chrome";
import { AgentDot, PixelAvatar, Rosette } from "../components/marks";
import { useLeo } from "../store";

/** New chat (PDF p5–7). With an agent id it becomes that agent's home (p22 header). */
export function LeoHome() {
  const ok = useMotionOK();
  const { agentId } = useParams();
  const navigate = useNavigate();
  const start = useLeo((s) => s.start);
  const agent = useLeo((s) => s.agents.find((a) => a.id === agentId));
  const [focus, setFocus] = useState(false);
  const [sending, setSending] = useState(false);

  if (agentId && !agent) return <Navigate to="/leo/agents" replace />;

  return (
    <div className="leo-screen leo-home">
      <TopBar
        title={
          agent ? (
            <span className="leo-agent-title">
              <AgentDot hue={agent.hue} />
              {agent.name}
            </span>
          ) : null
        }
      >
        {agent && <NewChatButton to={`/leo/agents/${agent.id}`} />}
      </TopBar>

      <div className="leo-home-stage">
        {agent ? (
          <motion.div className="leo-agent-hero" initial={ok ? { opacity: 0, scale: 0.9 } : false} animate={{ opacity: 1, scale: sending ? 0.6 : 1, y: sending ? -40 : 0 }} transition={spring.soft}>
            <PixelAvatar seed={agent.id} hue={agent.hue} size={88} />
            <h1>{agent.name}</h1>
            <p>{agent.description}</p>
          </motion.div>
        ) : (
          <motion.div
            className="leo-home-mark"
            animate={ok ? { scale: sending ? 0.35 : 1, y: sending ? -120 : 0, opacity: sending ? 0 : 1 } : undefined}
            transition={{ type: "spring", stiffness: 200, damping: 22 }}
          >
            <span className="leo-home-halo" aria-hidden />
            <Rosette size={140} state={sending ? "think" : focus ? "focus" : "idle"} />
            <h1 className="leo-sr">leo</h1>
          </motion.div>
        )}
      </div>

      <div className="leo-dock">
        <Composer
          autoFocus
          onFocusChange={setFocus}
          placeholder={agent ? `Message ${agent.name}...` : "Ask anything..."}
          onSend={(text, attachments) => {
            setSending(true);
            const id = start(text, { agentId: agent?.id, attachments });
            setTimeout(() => navigate(`/leo/c/${id}`), ok ? 160 : 0);
          }}
        />
      </div>
    </div>
  );
}
