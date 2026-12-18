/**
 * Pure aggregation of a player's recorded hands into behavior stats
 * (Mission 13). No React, no Supabase, no AI.
 */
import type {
  PlayerStats,
  PokerHandObservation,
  PokerStreet,
  ProfileConfidence,
} from "@/types/poker";

export type StatsObservation = Pick<
  PokerHandObservation,
  "street" | "position" | "action_tags" | "sizing_bucket" | "showdown_cards" | "board_texture"
>;

export function emptyStats(): PlayerStats {
  return {
    total: 0,
    byPosition: {},
    byAction: {},
    bySizing: {},
    byStreet: { preflop: 0, flop: 0, turn: 0, river: 0 },
    byBoardTexture: {},
    showdowns: 0,
  };
}

function bump(map: Record<string, number>, key: string | null | undefined) {
  if (!key) return;
  map[key] = (map[key] ?? 0) + 1;
}

const STREETS: readonly PokerStreet[] = ["preflop", "flop", "turn", "river"];

export function aggregateStats(observations: readonly StatsObservation[]): PlayerStats {
  const stats = emptyStats();
  for (const obs of observations) {
    stats.total += 1;
    bump(stats.byPosition, obs.position);
    for (const tag of new Set(obs.action_tags ?? [])) bump(stats.byAction, tag);
    bump(stats.bySizing, obs.sizing_bucket);
    if (STREETS.includes(obs.street)) stats.byStreet[obs.street] += 1;
    bump(stats.byBoardTexture, obs.board_texture);
    if (obs.showdown_cards) stats.showdowns += 1;
  }
  return stats;
}

/** low: <5 hands, medium: 5–19, high: 20+. */
export function confidenceFor(sampleCount: number): ProfileConfidence {
  if (sampleCount >= 20) return "high";
  if (sampleCount >= 5) return "medium";
  return "low";
}

/**
 * Share of recorded hands that carry any of `tags`, in [0, 1]. Each hand
 * counts a tag at most once, so the sum over tags is an upper bound that is
 * capped at 1.
 */
export function actionShare(stats: PlayerStats, tags: readonly string[]): number {
  if (stats.total === 0) return 0;
  const hits = tags.reduce((sum, tag) => sum + (stats.byAction[tag] ?? 0), 0);
  return Math.min(1, hits / stats.total);
}

export function sizingShare(stats: PlayerStats, buckets: readonly string[]): number {
  if (stats.total === 0) return 0;
  const hits = buckets.reduce((sum, b) => sum + (stats.bySizing[b] ?? 0), 0);
  return Math.min(1, hits / stats.total);
}
