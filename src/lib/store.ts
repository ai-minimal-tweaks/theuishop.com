"use client";
/**
 * Local-first persistence for saved components, recents,
 * user-created/imported components and per-component configurations.
 * Everything lives in localStorage; the store is designed so a remote
 * backend can replace `persist()`/`load()` later without touching the UI.
 */
import { useSyncExternalStore } from "react";
import type { ComponentDefinition, PropValues } from "./model";

export type Profile = { name: string; handle: string; hue: number };

export type State = {
  /** Hearted, to come back to. */
  saved: string[];
  /** Added to the bag, to download together. */
  bag: string[];
  recent: { id: string; at: string }[];
  userComponents: ComponentDefinition[];
  configs: Record<string, PropValues>;
  profile: Profile;
};

const KEY = "theuishop:v1";
/** Key used before the rename. Read once so nobody loses their saved components. */
const LEGACY_KEY = "figmassets:v1";

const EMPTY: State = {
  saved: [],
  bag: [],
  recent: [],
  userComponents: [],
  configs: {},
  profile: { name: "Guest Shopper", handle: "guest", hue: 215 },
};

let state: State = EMPTY;
let loaded = false;
/** A visitor's own components, read from storage but not yet checked. Kept so that saving meanwhile cannot lose them. */
let unchecked: ComponentDefinition[] | null = null;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY) ?? window.localStorage.getItem(LEGACY_KEY);
    if (!raw) {
      state = EMPTY;
      return;
    }
    const parsed = JSON.parse(raw) as Partial<State> & { collections?: unknown };
    delete parsed.collections; // collections were removed; drop legacy data
    // The bag used to be the only list, and was stored as `saved`. What people had in it stays in the bag.
    if (!parsed.bag) {
      parsed.bag = parsed.saved ?? [];
      parsed.saved = [];
    }
    unchecked = parsed.userComponents?.length ? parsed.userComponents : null;
    state = { ...EMPTY, ...parsed, userComponents: [] };
    if (unchecked) void check();
  } catch {
    state = EMPTY;
  }
}

/** Re-validates stored components, dropping any that no longer parse. Few visitors have any, so the validator loads on demand. */
async function check() {
  const { ComponentDefinition: schema } = await import("./schema");
  const good = (unchecked ?? []).flatMap((c) => {
    const r = schema.safeParse(c);
    return r.success && !state.userComponents.some((u) => u.id === r.data.id) ? [r.data] : [];
  });
  unchecked = null;
  state = { ...state, userComponents: [...state.userComponents, ...good] };
  listeners.forEach((l) => l());
}

function persist() {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(unchecked ? { ...state, userComponents: [...state.userComponents, ...unchecked] } : state));
  } catch {
    /* storage full or blocked — state still lives in memory */
  }
}

function set(updater: (s: State) => State) {
  load();
  state = updater(state);
  persist();
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  load();
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      loaded = false;
      load();
      listeners.forEach((l) => l());
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot() {
  load();
  return state;
}

export function useStore<T>(selector: (s: State) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => selector(getSnapshot()),
    () => selector(EMPTY),
  );
}

/** True once client state has been read (avoids empty-state flashes). */
export function useHydrated() {
  return useSyncExternalStore(
    subscribe,
    () => {
      load();
      return !unchecked;
    },
    () => false,
  );
}

/** The lists as they are right now, for event handlers. */
export const peek = () => getSnapshot();

const uid = () => Math.random().toString(36).slice(2, 10);

export const actions = {
  /** Flips an item in one of the two lists and says whether it is now in it. */
  toggle(list: "saved" | "bag", id: string) {
    let now = false;
    set((s) => {
      now = !s[list].includes(id);
      return { ...s, [list]: now ? [id, ...s[list]] : s[list].filter((x) => x !== id) };
    });
    return now;
  },
  visit(id: string) {
    set((s) => ({ ...s, recent: [{ id, at: new Date().toISOString() }, ...s.recent.filter((r) => r.id !== id)].slice(0, 24) }));
  },
  clearRecent() {
    set((s) => ({ ...s, recent: [] }));
  },
  saveConfig(id: string, values: PropValues) {
    set((s) => ({ ...s, configs: { ...s.configs, [id]: values } }));
  },
  clearConfig(id: string) {
    set((s) => {
      const configs = { ...s.configs };
      delete configs[id];
      return { ...s, configs };
    });
  },
  upsertUserComponent(def: ComponentDefinition) {
    set((s) => ({ ...s, userComponents: [def, ...s.userComponents.filter((c) => c.id !== def.id)] }));
  },
  deleteUserComponent(id: string) {
    set((s) => ({
      ...s,
      userComponents: s.userComponents.filter((c) => c.id !== id),
      saved: s.saved.filter((x) => x !== id),
      bag: s.bag.filter((x) => x !== id),
      recent: s.recent.filter((r) => r.id !== id),
    }));
  },
  updateProfile(patch: Partial<Profile>) {
    set((s) => ({ ...s, profile: { ...s.profile, ...patch } }));
  },
  resetAll() {
    unchecked = null;
    set(() => EMPTY);
  },
};

/* ------------------------------- Toasts ------------------------------- */

export type Toast = { id: string; title: string; description?: string; tone: "default" | "success" | "error" };
let toasts: Toast[] = [];
const toastListeners = new Set<() => void>();
const emitToasts = () => toastListeners.forEach((l) => l());

export function toast(title: string, opts: { description?: string; tone?: Toast["tone"] } = {}) {
  const t: Toast = { id: uid(), title, description: opts.description, tone: opts.tone ?? "default" };
  toasts = [...toasts, t].slice(-4);
  emitToasts();
  setTimeout(() => {
    toasts = toasts.filter((x) => x.id !== t.id);
    emitToasts();
  }, 3200);
}

const NO_TOASTS: Toast[] = [];
export function useToasts() {
  return useSyncExternalStore(
    (cb) => {
      toastListeners.add(cb);
      return () => toastListeners.delete(cb);
    },
    () => toasts,
    () => NO_TOASTS,
  );
}
