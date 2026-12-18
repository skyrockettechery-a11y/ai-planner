export type PokerColorCode = "red" | "blue" | "green" | "gray";

export type PokerStreet = "preflop" | "flop" | "turn" | "river";

export type PokerSizingBucket = "small" | "mid" | "large" | "overbet" | "jam" | "";

export interface PokerPlayer {
  id: string;
  user_id: string;
  venue: string;
  stakes_seen: string;
  display_name: string;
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
  raw_note: string | null;
  created_at: string;
}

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
