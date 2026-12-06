import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useSession } from "../stores/session";

export function useSignOut() {
  const nav = useNavigate();
  return async () => {
    try {
      await api("POST /v1/auth/logout", { body: {} });
    } catch {
      /* the session may already be gone */
    }
    useSession.getState().clear();
    nav("/hello", { replace: true });
  };
}
