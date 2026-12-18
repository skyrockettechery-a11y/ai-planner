/**
 * Builds the Gemini prompt for exploit advice (Mission 13).
 *
 * Redaction by construction: only whitelisted table-behavior fields are
 * copied into the prompt. Player alias (display_name), venue, free-text
 * notes (raw_note), appearance tags and any user/row ids are never included.
 */
import type {
  PlayerStats,
  PokerColorCode,
  PokerHandObservation,
} from "@/types/poker";

export const PROMPT_VERSION = "poker-advice-v1";

/** The only observation fields the model may see. */
export const PROMPT_OBSERVATION_FIELDS = [
  "street",
  "position",
  "action_tags",
  "sizing_bucket",
  "board_texture",
  "pot_type",
  "multiway",
  "stakes_label",
  "straddle",
  "showdown_cards",
  "outcome_tag",
] as const;

export type PromptObservation = Pick<
  PokerHandObservation,
  (typeof PROMPT_OBSERVATION_FIELDS)[number]
>;

export interface PromptProfileSnapshot {
  archetype_tag: string;
  color_code: PokerColorCode;
  leak_summary: string;
  exploit_summary: string;
}

export interface AdvicePromptInput {
  profile: PromptProfileSnapshot;
  stats: PlayerStats;
  sampleCount: number;
  /** Most recent first. */
  recent: readonly Partial<PokerHandObservation>[];
  /** The observation just recorded, if any. */
  latest: Partial<PokerHandObservation> | null;
}

/** Max observations included in the prompt. */
export const PROMPT_RECENT_LIMIT = 12;

/** Copies whitelisted fields only; unknown or sensitive keys are dropped. */
export function toPromptObservation(obs: Partial<PokerHandObservation>): PromptObservation {
  return {
    street: obs.street ?? "preflop",
    position: obs.position ?? "",
    action_tags: Array.isArray(obs.action_tags) ? [...obs.action_tags] : [],
    sizing_bucket: obs.sizing_bucket ?? "",
    board_texture: obs.board_texture ?? "",
    pot_type: obs.pot_type ?? "",
    multiway: obs.multiway === true,
    stakes_label: obs.stakes_label ?? "",
    straddle: obs.straddle ?? "",
    showdown_cards: obs.showdown_cards ?? null,
    outcome_tag: obs.outcome_tag ?? "",
  };
}

const INSTRUCTIONS = [
  "你是现场无限注德州扑克（常规盲注级别，可能有 straddle）的剥削型策略教练。",
  "根据下面的【现有画像】【统计】和【最近手牌观察】，对该对手做增量画像更新，并给出针对性打法建议。",
  "我的打法框架：紧凶（TAG）起手牌；重视 CO/BTN 位置优势；中等牌力优先控池，不在大底池里抓诈或跟注；",
  "听牌优先半诈唬；严格止损与时长控制；抗结果导向，只评价决策质量。",
  "要求：",
  "- archetype_tag：不超过 6 个汉字的风格标签（如 紧凶坚果流、松凶LAG、诚实跟注站、待观察）。",
  "- color_code：red=松凶，blue=紧凶/坚果流，green=诚实跟注站，gray=样本不足或无法判断。样本少于 5 手时优先 gray。",
  "- drift_warning：最新手牌与现有画像明显矛盾时为 true。",
  "- leak_summary / exploit_summary：各一句话，具体可执行。",
  "- preflop / postflop / sizing：每组最多 4 条 {situation, action, reason}，尺度用底池百分比或最大盲注倍数表达。",
  "- avoid：最多 4 条要避免的错误。",
  "- 只根据给出的牌桌行为数据推断，不要猜测或描述玩家的身份、外貌或任何个人信息。",
  "只输出符合 schema 的 JSON。",
].join("\n");

export function buildAdvicePrompt(input: AdvicePromptInput): string {
  const payload = {
    existing_profile: {
      archetype_tag: input.profile.archetype_tag,
      color_code: input.profile.color_code,
      leak_summary: input.profile.leak_summary,
      exploit_summary: input.profile.exploit_summary,
    },
    sample_count: input.sampleCount,
    stats: input.stats,
    latest_observation: input.latest ? toPromptObservation(input.latest) : null,
    recent_observations: input.recent
      .slice(0, PROMPT_RECENT_LIMIT)
      .map(toPromptObservation),
  };
  return `${INSTRUCTIONS}\n\n${JSON.stringify(payload)}`;
}
