/**
 * Schema for AI exploit advice (Mission 13): the response schema sent to
 * Gemini and a dependency-free validator for what comes back. Anything that
 * fails validation is treated as `invalid_response` and the rule-based
 * fallback is used instead.
 */
import type { AdviceBody, AdviceLine, PokerColorCode } from "@/types/poker";

/** Advice as produced by Gemini or the rules engine, before storage. */
export interface GeneratedAdvice extends AdviceBody {
  archetype_tag: string;
  color_code: PokerColorCode;
  drift_warning: boolean;
}

export const ADVICE_LIMITS = {
  archetypeTag: 12,
  summary: 160,
  lineSituation: 60,
  lineAction: 80,
  lineReason: 100,
  avoidItem: 80,
  linesPerGroup: 4,
} as const;

const COLORS: readonly PokerColorCode[] = ["red", "blue", "green", "gray"];

const LINE_SCHEMA = {
  type: "OBJECT",
  properties: {
    situation: { type: "STRING" },
    action: { type: "STRING" },
    reason: { type: "STRING" },
  },
  required: ["situation", "action", "reason"],
} as const;

/** Gemini `responseSchema` (OpenAPI subset). */
export const ADVICE_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    archetype_tag: { type: "STRING" },
    color_code: { type: "STRING", enum: [...COLORS] },
    drift_warning: { type: "BOOLEAN" },
    leak_summary: { type: "STRING" },
    exploit_summary: { type: "STRING" },
    preflop: { type: "ARRAY", items: LINE_SCHEMA },
    postflop: { type: "ARRAY", items: LINE_SCHEMA },
    sizing: { type: "ARRAY", items: LINE_SCHEMA },
    avoid: { type: "ARRAY", items: { type: "STRING" } },
  },
  required: [
    "archetype_tag",
    "color_code",
    "drift_warning",
    "leak_summary",
    "exploit_summary",
    "preflop",
    "postflop",
    "sizing",
    "avoid",
  ],
} as const;

/** Trims, collapses whitespace and cuts to `max` code points. */
export function clampText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  const collapsed = value.replace(/\s+/g, " ").trim();
  const chars = Array.from(collapsed);
  return chars.length > max ? chars.slice(0, max).join("") : collapsed;
}

function parseLines(value: unknown): AdviceLine[] | null {
  if (!Array.isArray(value)) return null;
  const lines: AdviceLine[] = [];
  for (const item of value) {
    if (lines.length >= ADVICE_LIMITS.linesPerGroup) break;
    if (!item || typeof item !== "object") continue;
    const raw = item as Record<string, unknown>;
    const line = {
      situation: clampText(raw.situation, ADVICE_LIMITS.lineSituation),
      action: clampText(raw.action, ADVICE_LIMITS.lineAction),
      reason: clampText(raw.reason, ADVICE_LIMITS.lineReason),
    };
    if (line.situation && line.action) lines.push(line);
  }
  return lines;
}

function parseAvoid(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  return value
    .map((item) => clampText(item, ADVICE_LIMITS.avoidItem))
    .filter(Boolean)
    .slice(0, ADVICE_LIMITS.linesPerGroup);
}

export type ParseResult = { ok: true; value: GeneratedAdvice } | { ok: false; reason: string };

/** Validates and normalizes a parsed JSON value from the model. */
export function parseGeneratedAdvice(raw: unknown): ParseResult {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, reason: "not an object" };
  }
  const obj = raw as Record<string, unknown>;

  const archetype_tag = clampText(obj.archetype_tag, ADVICE_LIMITS.archetypeTag);
  if (!archetype_tag) return { ok: false, reason: "archetype_tag" };

  const color_code = obj.color_code;
  if (typeof color_code !== "string" || !COLORS.includes(color_code as PokerColorCode)) {
    return { ok: false, reason: "color_code" };
  }

  const leak_summary = clampText(obj.leak_summary, ADVICE_LIMITS.summary);
  const exploit_summary = clampText(obj.exploit_summary, ADVICE_LIMITS.summary);
  if (!leak_summary || !exploit_summary) return { ok: false, reason: "summary" };

  const preflop = parseLines(obj.preflop);
  const postflop = parseLines(obj.postflop);
  const sizing = parseLines(obj.sizing);
  const avoid = parseAvoid(obj.avoid);
  if (!preflop || !postflop || !sizing || !avoid) return { ok: false, reason: "lists" };
  if (preflop.length + postflop.length + sizing.length === 0) {
    return { ok: false, reason: "empty advice" };
  }

  return {
    ok: true,
    value: {
      archetype_tag,
      color_code: color_code as PokerColorCode,
      drift_warning: obj.drift_warning === true,
      leak_summary,
      exploit_summary,
      preflop,
      postflop,
      sizing,
      avoid,
    },
  };
}

/** Parses model text that should be JSON, tolerating a ```json fence. */
export function parseJsonText(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)```$/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate) as unknown;
  } catch {
    return undefined;
  }
}
