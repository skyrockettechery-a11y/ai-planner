/**
 * Local-only poker table preferences (Mission 13): blind level, straddle and
 * optional venue, remembered in localStorage on this device. Never synced.
 */
import { POKER_STAKES_PRESETS, POKER_STRADDLE_OPTIONS, type PokerStraddle } from "@/types/poker";

export const POKER_TABLE_PREFS_STORAGE_KEY = "ai-planner-poker-table";

export interface PokerTablePrefs {
  stakesLabel: string;
  straddle: PokerStraddle;
  venue: string;
}

export const DEFAULT_POKER_TABLE_PREFS: PokerTablePrefs = {
  stakesLabel: "2/5",
  straddle: "none",
  venue: "",
};

type Listener = () => void;

let prefs: PokerTablePrefs | undefined;
const listeners = new Set<Listener>();

export function normalizePokerTablePrefs(raw: unknown): PokerTablePrefs {
  if (!raw || typeof raw !== "object") return DEFAULT_POKER_TABLE_PREFS;
  const value = raw as Record<string, unknown>;
  const straddles = POKER_STRADDLE_OPTIONS.map((o) => o.value as string);
  return {
    stakesLabel:
      typeof value.stakesLabel === "string" && POKER_STAKES_PRESETS.includes(value.stakesLabel)
        ? value.stakesLabel
        : DEFAULT_POKER_TABLE_PREFS.stakesLabel,
    straddle:
      typeof value.straddle === "string" && straddles.includes(value.straddle)
        ? (value.straddle as PokerStraddle)
        : DEFAULT_POKER_TABLE_PREFS.straddle,
    venue: typeof value.venue === "string" ? value.venue.slice(0, 40) : "",
  };
}

function load(): PokerTablePrefs {
  if (typeof window === "undefined") return DEFAULT_POKER_TABLE_PREFS;
  try {
    const raw = localStorage.getItem(POKER_TABLE_PREFS_STORAGE_KEY);
    return raw ? normalizePokerTablePrefs(JSON.parse(raw)) : DEFAULT_POKER_TABLE_PREFS;
  } catch {
    return DEFAULT_POKER_TABLE_PREFS;
  }
}

export function getPokerTablePrefsSnapshot(): PokerTablePrefs {
  if (!prefs) prefs = load();
  return prefs;
}

export function getServerPokerTablePrefsSnapshot(): PokerTablePrefs {
  return DEFAULT_POKER_TABLE_PREFS;
}

export function subscribePokerTablePrefs(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function updatePokerTablePrefs(patch: Partial<PokerTablePrefs>): void {
  prefs = normalizePokerTablePrefs({ ...getPokerTablePrefsSnapshot(), ...patch });
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(POKER_TABLE_PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Storage full or disabled: keep the in-memory value.
    }
  }
  for (const listener of listeners) listener();
}
