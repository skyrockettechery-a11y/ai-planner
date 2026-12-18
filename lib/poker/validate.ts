/**
 * Request validation for /api/poker/* (Mission 13). Pure; rejects anything
 * outside the known enums and length limits so only clean, behavior-only
 * data is stored.
 */
import {
  POKER_ACTION_TAGS,
  POKER_BOARD_TEXTURES,
  POKER_OUTCOME_TAGS,
  POKER_POSITIONS,
  POKER_POT_TYPES,
  POKER_SIZING_BUCKETS,
  POKER_STRADDLE_OPTIONS,
  POKER_STREETS,
  RAW_NOTE_MAX_LENGTH,
  type BoardTexture,
  type PokerSizingBucket,
  type PokerStraddle,
  type PokerStreet,
  type PotType,
} from "@/types/poker";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** One or two cards such as "A♠" or "A♠K♥". */
const SHOWDOWN_PATTERN = /^(?:[AKQJT2-9][♠♥♣♦]){1,2}$/u;
/** e.g. 1/2, 2/5, 5/10/20, 0.5/1 */
const STAKES_PATTERN = /^\d{1,5}(?:\.\d{1,2})?(?:\/\d{1,5}(?:\.\d{1,2})?){1,2}$/;

export interface ObservationInput {
  player_id: string;
  session_id: string | null;
  street: PokerStreet;
  position: string;
  action_tags: string[];
  sizing_bucket: PokerSizingBucket;
  showdown_cards: string | null;
  outcome_tag: string;
  raw_note: string | null;
  stakes_label: string;
  straddle: PokerStraddle;
  board_texture: BoardTexture;
  pot_type: PotType;
  multiway: boolean;
}

export type Validation<T> = { ok: true; value: T } | { ok: false; message: string };

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

function optionalEnum<T extends string>(
  value: unknown,
  allowed: readonly string[],
  field: string,
): Validation<T> {
  if (value === undefined || value === null || value === "") return { ok: true, value: "" as T };
  if (typeof value === "string" && allowed.includes(value)) return { ok: true, value: value as T };
  return { ok: false, message: `${field} 不合法` };
}

export function parsePlayerIdBody(body: unknown): Validation<{ player_id: string }> {
  const playerId = (body as { player_id?: unknown } | null)?.player_id;
  if (!isUuid(playerId)) return { ok: false, message: "缺少或非法的 player_id" };
  return { ok: true, value: { player_id: playerId } };
}

export function parseObservationBody(body: unknown): Validation<ObservationInput> {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, message: "请求体必须是 JSON 对象" };
  }
  const raw = body as Record<string, unknown>;

  if (!isUuid(raw.player_id)) return { ok: false, message: "缺少或非法的 player_id" };
  if (raw.session_id != null && !isUuid(raw.session_id)) {
    return { ok: false, message: "session_id 不合法" };
  }

  const streets = POKER_STREETS.map((s) => s.value as string);
  if (typeof raw.street !== "string" || !streets.includes(raw.street)) {
    return { ok: false, message: "street 不合法" };
  }

  const position = optionalEnum<string>(raw.position, POKER_POSITIONS, "position");
  if (!position.ok) return position;

  const tagsRaw = raw.action_tags ?? [];
  if (
    !Array.isArray(tagsRaw) ||
    tagsRaw.length > POKER_ACTION_TAGS.length ||
    !tagsRaw.every((t) => typeof t === "string" && POKER_ACTION_TAGS.includes(t))
  ) {
    return { ok: false, message: "action_tags 不合法" };
  }

  const sizing = optionalEnum<PokerSizingBucket>(
    raw.sizing_bucket,
    POKER_SIZING_BUCKETS.map((b) => b.value),
    "sizing_bucket",
  );
  if (!sizing.ok) return sizing;

  const outcome = optionalEnum<string>(raw.outcome_tag, POKER_OUTCOME_TAGS, "outcome_tag");
  if (!outcome.ok) return outcome;

  const straddle = optionalEnum<PokerStraddle>(
    raw.straddle,
    POKER_STRADDLE_OPTIONS.map((o) => o.value),
    "straddle",
  );
  if (!straddle.ok) return straddle;

  const board = optionalEnum<BoardTexture>(
    raw.board_texture,
    POKER_BOARD_TEXTURES.map((o) => o.value),
    "board_texture",
  );
  if (!board.ok) return board;

  const pot = optionalEnum<PotType>(raw.pot_type, POKER_POT_TYPES.map((o) => o.value), "pot_type");
  if (!pot.ok) return pot;

  let showdown: string | null = null;
  if (raw.showdown_cards != null && raw.showdown_cards !== "") {
    if (typeof raw.showdown_cards !== "string" || !SHOWDOWN_PATTERN.test(raw.showdown_cards)) {
      return { ok: false, message: "showdown_cards 不合法" };
    }
    showdown = raw.showdown_cards;
  }

  let stakes = "";
  if (raw.stakes_label != null && raw.stakes_label !== "") {
    if (typeof raw.stakes_label !== "string" || !STAKES_PATTERN.test(raw.stakes_label)) {
      return { ok: false, message: "stakes_label 不合法" };
    }
    stakes = raw.stakes_label;
  }

  let note: string | null = null;
  if (raw.raw_note != null && raw.raw_note !== "") {
    if (typeof raw.raw_note !== "string") return { ok: false, message: "raw_note 不合法" };
    const trimmed = raw.raw_note.trim();
    if (Array.from(trimmed).length > RAW_NOTE_MAX_LENGTH) {
      return { ok: false, message: `备注不能超过 ${RAW_NOTE_MAX_LENGTH} 字` };
    }
    note = trimmed || null;
  }

  if (raw.multiway != null && typeof raw.multiway !== "boolean") {
    return { ok: false, message: "multiway 不合法" };
  }

  return {
    ok: true,
    value: {
      player_id: raw.player_id,
      session_id: (raw.session_id as string | null | undefined) ?? null,
      street: raw.street as PokerStreet,
      position: position.value,
      action_tags: [...new Set(tagsRaw as string[])],
      sizing_bucket: sizing.value,
      showdown_cards: showdown,
      outcome_tag: outcome.value,
      raw_note: note,
      stakes_label: stakes,
      straddle: straddle.value,
      board_texture: board.value,
      pot_type: pot.value,
      multiway: raw.multiway === true,
    },
  };
}
