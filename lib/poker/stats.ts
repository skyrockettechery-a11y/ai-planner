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

/**
 * Action groups used for player classification. A hand counts toward a group
 * once if it carries any of the group's tags.
 */
export type ActionGroup = "aggressive" | "passive";

export const ACTION_GROUPS: Record<ActionGroup, readonly string[]> = {
  aggressive: ["3B", "4B", "Squeeze", "Check-Raise", "Jam", "Barrel", "Donk"],
  passive: ["Limp", "Call", "Check-Call"],
};

const ACTION_GROUP_NAMES = Object.keys(ACTION_GROUPS) as ActionGroup[];

export type StatsObservation = Pick<
  PokerHandObservation,
  "street" | "position" | "action_tags" | "sizing_bucket" | "showdown_cards" | "board_texture"
>;

export function emptyStats(): PlayerStats {
  return {
    total: 0,
    byPosition: {},
    byAction: {},
    byActionGroup: { aggressive: 0, passive: 0 },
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
    const tags = new Set(obs.action_tags ?? []);
    for (const tag of tags) bump(stats.byAction, tag);
    for (const group of ACTION_GROUP_NAMES) {
      if (ACTION_GROUPS[group].some((tag) => tags.has(tag))) bump(stats.byActionGroup, group);
    }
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
 * Share of recorded hands, in [0, 1], that carry at least one tag of the
 * action group. A hand with several of the group's tags counts once.
 */
export function actionGroupShare(stats: PlayerStats, group: ActionGroup): number {
  if (stats.total === 0) return 0;
  return Math.min(1, (stats.byActionGroup?.[group] ?? 0) / stats.total);
}

export function sizingShare(stats: PlayerStats, buckets: readonly string[]): number {
  if (stats.total === 0) return 0;
  const hits = buckets.reduce((sum, b) => sum + (stats.bySizing[b] ?? 0), 0);
  return Math.min(1, hits / stats.total);
}
