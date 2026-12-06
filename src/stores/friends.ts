/**
 * Friends and friend requests. Mercury only lets friends message or call
 * each other, so this store is the source of truth for "can I talk to them?".
 *
 *   friends   people who accepted (mutual)
 *   incoming  people who asked me
 *   outgoing  people I asked who haven't answered
 *
 * Writes are optimistic and roll back on failure. A 404 from the endpoints
 * means the backend hasn't shipped them yet: we show empty lists, never crash.
 */
import { create } from "zustand";
import type { User } from "@shared";
import { apiRaw } from "../lib/api";
import { HttpError } from "../lib/httpError";
import { onFrame } from "./chat";
import { useSession } from "./session";

export type FriendStatus = "none" | "friends" | "incoming" | "outgoing" | "self";

interface FriendsState {
  friends: User[];
  incoming: User[];
  outgoing: User[];
  loaded: boolean;
  loading: boolean;
  error: string | null;
  load: () => Promise<void>;
  /** Send a request, or accept one if they already asked. Returns the new status. */
  add: (user: User) => Promise<FriendStatus>;
  accept: (user: User) => Promise<void>;
  decline: (id: string) => Promise<void>;
  /** Unfriend, or cancel my outgoing request. */
  remove: (id: string) => Promise<void>;
  statusOf: (id: string, selfId?: string | null) => FriendStatus;
  reset: () => void;
}

const is404 = (e: unknown) => e instanceof HttpError && e.status === 404;
const without = (list: User[], id: string) => list.filter((u) => u.id !== id);

const INITIAL = {
  friends: [] as User[],
  incoming: [] as User[],
  outgoing: [] as User[],
  loaded: false,
  loading: false,
  error: null as string | null,
};

let inflight: Promise<void> | null = null;

export const useFriends = create<FriendsState>((set, get) => ({
  ...INITIAL,

  load: () => {
    if (inflight) return inflight;
    set({ loading: true, error: null });
    inflight = (async () => {
      try {
        const [list, reqs] = await Promise.all([
          apiRaw<User[]>("GET /v1/friends"),
          apiRaw<{ incoming: User[]; outgoing: User[] }>("GET /v1/friends/requests").catch((e) => {
            if (is404(e)) return { incoming: [], outgoing: [] };
            throw e;
          }),
        ]);
        set({
          friends: Array.isArray(list) ? list : [],
          incoming: reqs?.incoming ?? [],
          outgoing: reqs?.outgoing ?? [],
          loaded: true,
        });
      } catch (e) {
        if (is404(e)) set({ ...INITIAL, loaded: true });
        else set({ loaded: true, error: e instanceof Error ? e.message : "Couldn't load friends" });
      } finally {
        set({ loading: false });
        inflight = null;
      }
    })();
    return inflight;
  },

  add: async (user) => {
    const before = get().statusOf(user.id);
    if (before === "friends" || before === "outgoing") return before;
    const prev = { friends: get().friends, incoming: get().incoming, outgoing: get().outgoing };
    // Accepting someone who asked first makes us friends right away.
    if (before === "incoming") set({ friends: [...prev.friends, user], incoming: without(prev.incoming, user.id) });
    else set({ outgoing: [...prev.outgoing, user] });
    try {
      const r = await apiRaw<{ status?: FriendStatus; ok?: true }>("POST /v1/friends", { body: { user_id: user.id } });
      const status = r?.status ?? (before === "incoming" ? "friends" : "outgoing");
      if (status === "friends" && !get().friends.some((f) => f.id === user.id)) {
        set({ friends: [...get().friends, user], outgoing: without(get().outgoing, user.id), incoming: without(get().incoming, user.id) });
      }
      return status;
    } catch {
      set(prev);
      throw new Error(before === "incoming" ? "Couldn't accept that request" : "Couldn't send the request");
    }
  },

  accept: async (user) => {
    await get().add(user);
  },

  decline: async (id) => {
    const prev = get().incoming;
    set({ incoming: without(prev, id) });
    try {
      await apiRaw("POST /v1/friends/:id/decline", { params: { id } });
    } catch {
      set({ incoming: prev });
      throw new Error("Couldn't decline that request");
    }
  },

  remove: async (id) => {
    const prev = { friends: get().friends, outgoing: get().outgoing };
    set({ friends: without(prev.friends, id), outgoing: without(prev.outgoing, id) });
    try {
      await apiRaw<{ ok: true }>("DELETE /v1/friends/:id", { params: { id } });
    } catch {
      set(prev);
      throw new Error("Couldn't update that friendship");
    }
  },

  statusOf: (id, selfId) => {
    if (selfId && id === selfId) return "self";
    const s = get();
    if (s.friends.some((u) => u.id === id)) return "friends";
    if (s.incoming.some((u) => u.id === id)) return "incoming";
    if (s.outgoing.some((u) => u.id === id)) return "outgoing";
    return "none";
  },

  reset: () => set({ ...INITIAL }),
}));

/** React hook: the live friendship status with one person. */
export function useFriendStatus(id: string | null | undefined, selfId?: string | null): FriendStatus {
  return useFriends((s) => (id ? s.statusOf(id, selfId) : "none"));
}

/** True for the official account and other bots: they don't need a request. */
export const isOfficial = (u: Pick<User, "official" | "username"> | null | undefined) => !!u?.official;

// Live updates: someone asked, accepted, declined or unfriended. Reload the lists
// (small) rather than patching, so every screen agrees within one round trip.
let reloadTimer: ReturnType<typeof setTimeout> | undefined;
onFrame((f) => {
  if (f.t !== "friends.changed") return;
  clearTimeout(reloadTimer);
  reloadTimer = setTimeout(() => void useFriends.getState().load(), 120);
});

useSession.subscribe((s, prev) => {
  if (s.token !== prev.token) useFriends.getState().reset();
});
