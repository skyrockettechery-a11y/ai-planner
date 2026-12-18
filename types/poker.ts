/**
 * Client-safe poker types and constants (Mission 13).
 * Nothing in here may contain API keys or provider configuration.
 *
 * Privacy boundary: a player profile describes table behavior only
 * (positions, actions, sizing, board texture, sample size, advice).
 * `display_name` is a self-chosen alias, `appearance_tags` stays empty
 * (enforced by migration 004) and `raw_note` never leaves the database.
 */
export type PokerColorCode = "red" | "blue" | "green" | "gray";

export type PokerStreet = "preflop" | "flop" | "turn" | "river";

export type PokerSizingBucket = "small" | "mid" | "large" | "overbet" | "jam" | "";

export type PokerStraddle = "none" | "utg" | "button" | "auto" | "";

export type BoardTexture = "dry" | "semi_wet" | "wet" | "paired" | "monotone" | "";

export type PotType = "limped" | "srp" | "3bp" | "4bp" | "";

/** low: <5 hands, medium: 5–19, high: 20+. */
export type ProfileConfidence = "low" | "medium" | "high";

export type AdviceSource = "gemini" | "rules";

export interface PokerPlayer {
  id: string;
  user_id: string;
  venue: string;
  stakes_seen: string;
  /** Self-chosen alias such as "S3 Reg". Never a real name; never sent to AI. */
  display_name: string;
  /** Legacy 003 column. Must stay empty (behavior-only profiles). */
  appearance_tags: string[];
  archetype_tag: string;
  color_code: PokerColorCode;
  leak_summary: string;
  exploit_summary: string;
  drift_warning: boolean;
  sample_count: number;
  updated_at: string;
  created_at: string;
}

/** Aggregated counts over a player's recorded hands (server-computed). */
export interface PlayerStats {
  total: number;
  byPosition: Record<string, number>;
  byAction: Record<string, number>;
  /** Hands with at least one tag of each action group; a hand counts once. */
  byActionGroup: Record<string, number>;
  bySizing: Record<string, number>;
  byStreet: Record<PokerStreet, number>;
  byBoardTexture: Record<string, number>;
  showdowns: number;
}

/** poker_players row with the Mission 13 (migration 004) columns. */
export interface PlayerProfile extends PokerPlayer {
  stats: PlayerStats | Record<string, never>;
  confidence: ProfileConfidence;
  last_advice_source: AdviceSource | "none";
  last_analyzed_at: string | null;
}

export interface AdviceLine {
  situation: string;
  action: string;
  reason: string;
}

/** Structured advice body, stored as poker_exploit_advice.advice. */
export interface AdviceBody {
  leak_summary: string;
  exploit_summary: string;
  preflop: AdviceLine[];
  postflop: AdviceLine[];
  sizing: AdviceLine[];
  avoid: string[];
}

/** AI failure reasons surfaced to the client (never upstream error text). */
export type PokerAiErrorCode =
  | "not_configured"
  | "timeout"
  | "rate_limited"
  | "upstream_auth"
  | "upstream_error"
  | "invalid_response"
  | "blocked"
  | "network";

/** Request/validation/storage errors from /api/poker/*. */
export type PokerApiErrorCode =
  | "unauthenticated"
  | "not_configured"
  | "invalid_input"
  | "player_not_found"
  | "db_error";

/** poker_exploit_advice row. */
export interface ExploitAdvice {
  id: string;
  player_id: string;
  observation_id: string | null;
  source: AdviceSource;
  model: string | null;
  prompt_version: string;
  archetype_tag: string;
  color_code: PokerColorCode;
  confidence: ProfileConfidence;
  drift_warning: boolean;
  sample_count: number;
  advice: AdviceBody;
  error_code: PokerAiErrorCode | null;
  created_at: string;
}

/** 200 response of POST /api/poker/analyze and POST /api/poker/advice. */
export interface PokerAdviceResponse {
  player: PlayerProfile;
  observation: PokerHandObservation | null;
  advice: ExploitAdvice;
  source: AdviceSource;
  /** Set when the AI was skipped or failed and rules produced the advice. */
  error_code: PokerAiErrorCode | null;
}

export interface PokerApiErrorResponse {
  error: PokerApiErrorCode;
  message: string;
}

export interface PokerSession {
  id: string;
  user_id: string;
  venue: string;
  stakes: string;
  buy_in: number | null;
  cash_out: number | null;
  started_at: string;
  ended_at: string | null;
}

export interface PokerSessionSeat {
  id: string;
  session_id: string;
  user_id: string;
  seat_no: number;
  player_id: string | null;
  is_temp_reg: boolean;
}

export interface PokerHandObservation {
  id: string;
  user_id: string;
  player_id: string;
  session_id: string | null;
  street: PokerStreet;
  position: string;
  action_tags: string[];
  sizing_bucket: PokerSizingBucket;
  showdown_cards: string | null;
  outcome_tag: string;
  /** Free-text note, <=140 chars. Stored only; never sent to AI. */
  raw_note: string | null;
  stakes_label: string;
  straddle: PokerStraddle;
  board_texture: BoardTexture;
  pot_type: PotType;
  multiway: boolean;
  created_at: string;
}

export const RAW_NOTE_MAX_LENGTH = 140;

export const POKER_STREETS: { value: PokerStreet; label: string }[] = [
  { value: "preflop", label: "翻前" },
  { value: "flop", label: "翻牌" },
  { value: "turn", label: "转牌" },
  { value: "river", label: "河牌" },
];

export const POKER_POSITIONS = ["UTG", "MP", "HJ", "CO", "BTN", "SB", "BB", "STR"];

export const POKER_ACTION_TAGS = [
  "Limp",
  "Open",
  "Call",
  "3B",
  "4B",
  "Squeeze",
  "C-bet",
  "Check-Call",
  "Check-Raise",
  "Donk",
  "Float",
  "Barrel",
  "Jam",
];

export const POKER_SIZING_BUCKETS: { value: PokerSizingBucket; label: string }[] = [
  { value: "small", label: "小 <40%" },
  { value: "mid", label: "中 50-75%" },
  { value: "large", label: "大 >75%" },
  { value: "overbet", label: "超池" },
  { value: "jam", label: "All-in" },
];

export const POKER_OUTCOME_TAGS = ["秀牌", "赢池", "弃牌", "偷鸡", "跟到底", "河牌领打"];

export const POKER_BOARD_TEXTURES: { value: BoardTexture; label: string }[] = [
  { value: "dry", label: "干燥" },
  { value: "semi_wet", label: "半湿" },
  { value: "wet", label: "湿润" },
  { value: "paired", label: "公对" },
  { value: "monotone", label: "单色" },
];

export const POKER_POT_TYPES: { value: PotType; label: string }[] = [
  { value: "limped", label: "Limp 池" },
  { value: "srp", label: "单加注" },
  { value: "3bp", label: "3B 池" },
  { value: "4bp", label: "4B 池" },
];

export const POKER_STRADDLE_OPTIONS: { value: PokerStraddle; label: string }[] = [
  { value: "none", label: "无 Straddle" },
  { value: "utg", label: "UTG Straddle" },
  { value: "button", label: "BTN Straddle" },
  { value: "auto", label: "Auto Straddle" },
];

/** Common live cash blind levels; straddle is chosen separately. */
export const POKER_STAKES_PRESETS = ["1/2", "1/3", "2/3", "2/5", "5/5", "5/10", "10/20"];

export const POKER_RANKS = ["A", "K", "Q", "J", "T", "9", "8", "7", "6", "5", "4", "3", "2"];
export const POKER_SUITS = ["♠", "♥", "♣", "♦"];

export const COLOR_CODE_META: Record<
  PokerColorCode,
  { label: string; dot: string; badge: string }
> = {
  red: {
    label: "松凶 LAG",
    dot: "bg-rose-500",
    badge: "bg-rose-50 text-rose-700 border-rose-200",
  },
  blue: {
    label: "紧凶坚果流",
    dot: "bg-sky-500",
    badge: "bg-sky-50 text-sky-700 border-sky-200",
  },
  green: {
    label: "诚实跟注站",
    dot: "bg-emerald-500",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  gray: {
    label: "待观察",
    dot: "bg-zinc-400",
    badge: "bg-zinc-100 text-zinc-600 border-zinc-200",
  },
};
