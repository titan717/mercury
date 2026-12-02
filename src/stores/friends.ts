/**
 * Friends: the accepted list behind /friends/add. The screen keeps its own
 * search state; this store only owns the friend list itself. A 404 from the
 * endpoints means the backend hasn't shipped them yet: we show an empty list,
 * never crash.
 */
import { create } from "zustand";
import type { User } from "@shared";
import { apiRaw } from "../lib/api";
import { HttpError } from "../lib/httpError";

interface FriendsState {
  friends: User[];
  loaded: boolean;
  loading: boolean;
  error: string | null;
  load: () => Promise<void>;
  add: (user: User) => Promise<void>;
  remove: (id: string) => Promise<void>;
  reset: () => void;
}

const is404 = (e: unknown) => e instanceof HttpError && e.status === 404;

const INITIAL = {
  friends: [] as User[],
  loaded: false,
  loading: false,
  error: null as string | null,
};

export const useFriends = create<FriendsState>((set, get) => ({
  ...INITIAL,

  load: async () => {
    if (get().loading) return;
    set({ loading: true, error: null });
    try {
      const list = await apiRaw<User[]>("GET /v1/friends");
      set({ friends: Array.isArray(list) ? list : [], loaded: true });
    } catch (e) {
      if (is404(e)) set({ friends: [], loaded: true });
      else set({ loaded: true, error: e instanceof Error ? e.message : "Couldn’t load friends" });
    } finally {
      set({ loading: false });
    }
  },

  add: async (user) => {
    if (get().friends.some((f) => f.id === user.id)) return;
    set({ friends: [...get().friends, user] });
    try {
      await apiRaw<{ ok: true }>("POST /v1/friends", { body: { user_id: user.id } });
    } catch {
      set({ friends: get().friends.filter((f) => f.id !== user.id) });
      throw new Error("Couldn’t add that friend");
    }
  },

  remove: async (id) => {
    const prev = get().friends;
    set({ friends: prev.filter((f) => f.id !== id) });
    try {
      await apiRaw<{ ok: true }>("DELETE /v1/friends/:id", { params: { id } });
    } catch {
      set({ friends: prev });
      throw new Error("Couldn’t remove that friend");
    }
  },

  reset: () => set({ ...INITIAL }),
}));
