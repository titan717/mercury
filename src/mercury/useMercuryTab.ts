import { useState } from "react";
import { useNavigate } from "react-router-dom";
import type { TabId } from "./components/BottomNav";

/**
 * Keeps the Mercury tab bar honest while the app grows screen by screen.
 * Chats and Meetings have real routes; the other two stay local placeholders.
 */
export function useMercuryTab(initial: TabId) {
  const [active, setActive] = useState<TabId>(initial);
  const navigate = useNavigate();

  function select(id: TabId) {
    setActive(id);
    if (id === "chats") {
      navigate("/chats");
      return;
    }
    if (id === "meetings") {
      navigate("/meetings");
    }
  }

  return { active, select };
}
