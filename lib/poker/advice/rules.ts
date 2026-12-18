/**
 * Deterministic rule-based exploit advice (Mission 13). Used when Gemini is
 * not configured, fails, times out or returns invalid output, so a saved
 * hand always comes back with usable advice.
 */
import { getHandbookTipsForColor } from "@/lib/poker/handbookData";
import { actionShare, sizingShare } from "@/lib/poker/stats";
import type { GeneratedAdvice } from "@/lib/poker/advice/schema";
import type { PlayerStats, PokerColorCode } from "@/types/poker";

/** Below this many hands the rules keep the player gray (待观察). */
export const RULES_MIN_SAMPLE = 5;

export const AGGRESSIVE_TAGS = ["3B", "4B", "Squeeze", "Check-Raise", "Jam", "Barrel", "Donk"];
export const PASSIVE_TAGS = ["Limp", "Call", "Check-Call"];
export const BIG_SIZING = ["large", "overbet", "jam"];

export function classifyColor(stats: PlayerStats, sampleCount: number): PokerColorCode {
  if (sampleCount < RULES_MIN_SAMPLE || stats.total < RULES_MIN_SAMPLE) return "gray";
  const aggression = actionShare(stats, AGGRESSIVE_TAGS);
  const passive = actionShare(stats, PASSIVE_TAGS);
  const big = sizingShare(stats, BIG_SIZING);

  if (aggression >= 0.35) return "red";
  if (passive >= 0.5 && aggression < 0.2) return "green";
  if (big >= 0.3 && aggression < 0.35) return "blue";
  return "gray";
}

export function buildRuleAdvice(
  stats: PlayerStats,
  sampleCount: number,
  previousColor: PokerColorCode | null = null,
): GeneratedAdvice {
  const color = classifyColor(stats, sampleCount);
  const tips = getHandbookTipsForColor(color);
  const drift =
    previousColor !== null &&
    previousColor !== "gray" &&
    color !== "gray" &&
    previousColor !== color;

  return {
    archetype_tag: tips.archetype,
    color_code: color,
    drift_warning: drift,
    leak_summary: tips.leak,
    exploit_summary: tips.exploit,
    preflop: tips.preflop.map((line) => ({ ...line })),
    postflop: tips.postflop.map((line) => ({ ...line })),
    sizing: tips.sizing.map((line) => ({ ...line })),
    avoid: [...tips.avoid],
  };
}
