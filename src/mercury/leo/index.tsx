import { Route } from "react-router-dom";
import { LeoLayout } from "./LeoLayout";
import { LeoHome } from "./pages/Home";
import { LeoThread } from "./pages/Thread";
import { LeoAgents, LeoLibrary } from "./pages/Lists";

/**
 * leo routes (new_ai-screen-source-of-truth.pdf):
 *   /leo                 new chat (p5–7)
 *   /leo/c/:chatId       conversation, steps, questions, menu (p8–20)
 *   /leo/agents          agents list (p21)
 *   /leo/agents/:agentId agent chat home (p22)
 *   /leo/connectors | skills | scheduled | knowledge | apis   drawer sections (p2–3)
 */
export function leoRoutes() {
  return (
    <Route path="/leo" element={<LeoLayout />}>
      <Route index element={<LeoHome />} />
      <Route path="c/:chatId" element={<LeoThread />} />
      <Route path="agents" element={<LeoAgents />} />
      <Route path="agents/:agentId" element={<LeoHome />} />
      <Route path="connectors" element={<LeoLibrary kind="connectors" />} />
      <Route path="skills" element={<LeoLibrary kind="skills" />} />
      <Route path="scheduled" element={<LeoLibrary kind="scheduled" />} />
      <Route path="knowledge" element={<LeoLibrary kind="knowledge" />} />
      <Route path="apis" element={<LeoLibrary kind="apis" />} />
    </Route>
  );
}
