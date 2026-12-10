import { loadDeviceKey } from "./lib/e2e";
import { useShallow } from "zustand/react/shallow";
import { lazy, Suspense, useEffect } from "react";
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { configureApi, api } from "./lib/api";
import { applyAppearance } from "./lib/theme";
import { useSession } from "./stores/session";
import { useSettings } from "./stores/settings";
import { useFlags } from "./lib/flags";
import { startChat, stopChat } from "./stores/chat";
import { Spinner } from "./ui";
import { loaders, prefetchLikely } from "./routeLoaders";
import { RouteBoundary } from "./ui/RouteBoundary";
import "./m/device/device.css";
import "./m/m.css";
import "./m/voxel.css";
import "./m/plugins.css";
import "./m/screens.css";
import "./m/extras.css";
import "./m/connected.css";
import "./m/qol.css";
import "./m/dark.css";

const named = <K extends keyof typeof loaders, N extends string>(k: K, name: N) =>
  lazy(() => loaders[k]().then((m) => ({ default: (m as unknown as Record<N, React.ComponentType>)[name] })));

const MxShell = lazy(() => import("./m/Shell").then((m) => ({ default: m.MxShell })));
const HomeScreen = named("home", "HomeScreen");
const ChatsScreen = named("chats", "ChatsScreen");
const ActivityScreen = named("activity", "ActivityScreen");
const CallsScreen = named("activity", "CallsScreen");
const DocksIndex = named("docks", "DocksIndex");
const DockScreen = named("docks", "DockScreen");
const AgentsScreen = named("agents", "AgentsScreen");
const SettingsScreen = named("settings", "SettingsScreen");
const PersonScreen = named("person", "PersonScreen");
const ChangelogScreen = named("changelog", "ChangelogScreen");
const Hello = named("auth", "Hello");
const SignIn = named("auth", "SignIn");
const SignUp = named("auth", "SignUp");
const Forgot = named("auth", "Forgot");
const Reset = named("auth", "Reset");
const Verify = named("auth", "Verify");
const Onboarding = named("onboarding", "Onboarding");
const ConnectScreen = named("connect", "ConnectScreen");
const LegalScreen = named("legal", "LegalScreen");
const DownloadScreen = named("download", "DownloadScreen");

const MomentsPage = lazy(() => import("./routes/moments"));
const NotesPage = lazy(() => import("./routes/notes"));
const TasksPage = lazy(() => import("./routes/tasks"));
const VaultPage = lazy(() => import("./routes/vault"));

function useAppearance() {
  const v = useSettings(
    useShallow((s) => ({
      theme: s.theme,
      accent: s.accent,
      font: s.font,
      reduceMotion: s.reduceMotion,
      bubbleStyle: s.bubbleStyle,
      density: s.density,
      radiusScale: s.radiusScale,
      fontScale: s.fontScale,
      navLayout: s.navLayout,
      avatarShape: s.avatarShape,
      mascotMotion: s.mascotMotion,
    })),
  );
  useEffect(() => {
    // Mercury is dark-only; legacy screens embedded in the shell follow suit.
    applyAppearance({ ...v, theme: "dark", mascotMotion: "off" });
    document.documentElement.dataset.reduceMotion = String(v.reduceMotion);
    if (v.theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: light)");
    const on = () => applyAppearance(v);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [v]);
}

/** Mercury's own light/dark switch, separate from the legacy screens' theme. */
function useMxTheme() {
  const mode = useSettings((s) => s.mxTheme ?? "light");
  useEffect(() => {
    const root = document.documentElement;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const t = mode === "system" ? (mq.matches ? "dark" : "light") : mode;
      root.dataset.mxTheme = t;
      root.style.colorScheme = t;
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", t === "dark" ? "#120f1d" : "#ece7fb");
    };
    apply();
    if (mode !== "system") return;
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [mode]);
}

function RequireAuth({ children }: { children: JSX.Element }) {
  const token = useSession((s) => s.token);
  const ready = useSession((s) => s.ready);
  const loc = useLocation();
  if (!ready)
    return (
      <div className="page-loading">
        <Spinner size={22} />
      </div>
    );
  if (!token)
    return <Navigate to="/hello" replace state={{ from: loc.pathname }} />;
  return children;
}

export function App() {
  useAppearance();
  useMxTheme();
  const token = useSession((s) => s.token);
  const navigate = useNavigate();
  const flags = useFlags((s) => s.flags);
  const loadFlags = useFlags((s) => s.load);
  const restore = useSession((s) => s.restore);

  useEffect(() => {
    void restore();
  }, [restore]);

  const userId = useSession((s) => s.user?.id);
  useEffect(() => {
    if (userId) void loadDeviceKey(userId);
  }, [userId]);

  useEffect(() => {
    configureApi({
      getToken: () => useSession.getState().token,
      onUnauthorized: () => {
        useSession.getState().clear();
        navigate("/hello", { replace: true });
      },
    });
  }, [navigate]);

  useEffect(() => {
    if (!token) {
      stopChat();
      return;
    }
    startChat();
    prefetchLikely();
    void loadFlags();
    api("GET /v1/me")
      .then((u) => useSession.getState().setUser(u))
      .catch(() => {});
  }, [token]);

  const fallback = (
    <div className="page-loading">
      <Spinner size={22} />
    </div>
  );

  const authed = (el: JSX.Element) =>
    token ? <Navigate to="/home" replace /> : el;
  const exp = (el: JSX.Element) =>
    flags.experimental ? (
      <div className="legacy">{el}</div>
    ) : (
      <Navigate to="/chats" replace />
    );

  return (
    <Suspense fallback={fallback}>
      <Routes>
        <Route
          path="/"
          element={<Navigate to={token ? "/home" : "/hello"} replace />}
        />
        <Route path="/hello" element={authed(<Hello />)} />
        <Route
          path="/welcome"
          element={<Navigate to={token ? "/home" : "/hello"} replace />}
        />
        <Route path="/login/*" element={authed(<SignIn />)} />
        <Route path="/signup/*" element={authed(<SignUp />)} />
        <Route path="/forgot" element={<Forgot />} />
        <Route path="/reset" element={<Reset />} />
        <Route path="/verify" element={<Verify />} />
        <Route path="/download" element={<RouteBoundary><DownloadScreen /></RouteBoundary>} />
        <Route path="/legal" element={<RouteBoundary><LegalScreen /></RouteBoundary>} />
        <Route path="/legal/:doc" element={<RouteBoundary><LegalScreen /></RouteBoundary>} />
        <Route path="/terms" element={<Navigate to="/legal/terms" replace />} />
        <Route path="/privacy" element={<Navigate to="/legal/privacy" replace />} />
        <Route
          path="/start"
          element={
            <RequireAuth>
              <Onboarding />
            </RequireAuth>
          }
        />
        <Route
          element={
            <RequireAuth>
              <MxShell />
            </RequireAuth>
          }
        >
          <Route path="/home" element={<HomeScreen />} />
          <Route path="/chats" element={<ChatsScreen />} />
          <Route path="/chats/:id" element={<ChatsScreen />} />
          <Route path="/activity" element={<ActivityScreen />} />
          <Route
            path="/docks"
            element={
              flags.docks ? <DocksIndex /> : <Navigate to="/chats" replace />
            }
          />
          <Route
            path="/docks/:id"
            element={
              flags.docks ? <DockScreen /> : <Navigate to="/chats" replace />
            }
          />
          <Route
            path="/docks/:id/:channelId"
            element={
              flags.docks ? <DockScreen /> : <Navigate to="/chats" replace />
            }
          />
          <Route
            path="/ai/:id?"
            element={
              flags.ai ? <AgentsScreen /> : <Navigate to="/chats" replace />
            }
          />
          {["/ai/d/:chatId", "/ai/term/:termId?", "/ai/device/:section?"].map((p) => (
            <Route
              key={p}
              path={p}
              element={
                flags.ai ? <AgentsScreen /> : <Navigate to="/chats" replace />
              }
            />
          ))}
          <Route path="/connect" element={<ConnectScreen />} />
          <Route path="/calls" element={<CallsScreen />} />
          <Route path="/settings" element={<SettingsScreen />} />
          <Route path="/settings/:section" element={<SettingsScreen />} />
          <Route path="/u/:username" element={<PersonScreen />} />
          <Route path="/changelog" element={<ChangelogScreen />} />
          <Route path="/moments" element={exp(<MomentsPage />)} />
          <Route path="/notes" element={exp(<NotesPage />)} />
          <Route path="/notes/:id" element={exp(<NotesPage />)} />
          <Route path="/tasks" element={exp(<TasksPage />)} />
          <Route path="/vault" element={exp(<VaultPage />)} />
        </Route>
        <Route
          path="/notifications"
          element={<Navigate to="/activity" replace />}
        />
        <Route
          path="/profile"
          element={<Navigate to="/settings/profile" replace />}
        />
        <Route path="/mercury/*" element={<Navigate to="/home" replace />} />
        <Route path="/meetings" element={<Navigate to="/calls" replace />} />
        <Route
          path="*"
          element={<Navigate to={token ? "/home" : "/hello"} replace />}
        />
      </Routes>
    </Suspense>
  );
}
