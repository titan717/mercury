import { forgetDevice } from "../lib/e2e";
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
    // Signing out removes this device's copy of the encryption key; signing in restores it.
    await forgetDevice().catch(() => {});
    useSession.getState().clear();
    nav("/hello", { replace: true });
  };
}
