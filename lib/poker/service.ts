/**
 * SERVER ONLY. Poker advice pipeline shared by /api/poker/analyze and
 * /api/poker/advice (Mission 13).
 *
 * Flow: (optionally) store the observation → recount samples → aggregate
 * stats → Gemini, or rules on any AI failure → append poker_exploit_advice →
 * update the poker_players snapshot. Every query is scoped to the session
 * user id; RLS enforces the same.
 */
import "server-only";

import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { generateAdvice } from "@/lib/poker/advice/generate";
import { PROMPT_VERSION } from "@/lib/poker/advice/prompt";
import { getGeminiConfig } from "@/lib/poker/gemini/config";
import { logPokerAi } from "@/lib/poker/log";
import { aggregateStats, confidenceFor } from "@/lib/poker/stats";
import type { ObservationInput } from "@/lib/poker/validate";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type {
  ExploitAdvice,
  PlayerProfile,
  PokerAdviceResponse,
  PokerApiErrorCode,
  PokerApiErrorResponse,
  PokerHandObservation,
} from "@/types/poker";

/** Observations used for stats; the prompt uses the most recent of these. */
const STATS_WINDOW = 200;

const OBSERVATION_COLUMNS =
  "street, position, action_tags, sizing_bucket, showdown_cards, outcome_tag, stakes_label, straddle, board_texture, pot_type, multiway, created_at";

const API_ERROR_STATUS: Record<PokerApiErrorCode, number> = {
  unauthenticated: 401,
  invalid_input: 400,
  player_not_found: 404,
  not_configured: 503,
  db_error: 500,
};

const API_ERROR_MESSAGES: Record<PokerApiErrorCode, string> = {
  unauthenticated: "未登录，请先登录后再使用牌桌分析器。",
  invalid_input: "提交的数据不合法。",
  player_not_found: "未找到对应玩家档案。",
  not_configured: "服务器未配置 Supabase。",
  db_error: "数据库操作失败，请稍后重试。",
};

export function pokerError(code: PokerApiErrorCode, message?: string) {
  const body: PokerApiErrorResponse = { error: code, message: message ?? API_ERROR_MESSAGES[code] };
  return NextResponse.json(body, { status: API_ERROR_STATUS[code] });
}

export async function getPokerSession(): Promise<
  { supabase: SupabaseClient; userId: string } | { error: NextResponse }
> {
  let supabase: SupabaseClient;
  try {
    supabase = (await createServerSupabaseClient()) as unknown as SupabaseClient;
  } catch {
    return { error: pokerError("not_configured") };
  }
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return { error: pokerError("unauthenticated") };
  return { supabase, userId: data.user.id };
}

function dbFailure(route: string, stage: string, error: { code?: string } | null) {
  // Postgres error code only; messages can echo row values.
  console.error(`[${route}] ${stage} failed (${error?.code ?? "unknown"})`);
  return pokerError("db_error");
}

export async function runAdvicePipeline(params: {
  route: string;
  supabase: SupabaseClient;
  userId: string;
  playerId: string;
  observation: ObservationInput | null;
}): Promise<NextResponse> {
  const { route, supabase, userId, playerId } = params;
  const requestId = crypto.randomUUID();

  const { data: player, error: playerErr } = await supabase
    .from("poker_players")
    .select("*")
    .eq("id", playerId)
    .eq("user_id", userId)
    .maybeSingle();
  if (playerErr) return dbFailure(route, "load player", playerErr);
  if (!player) return pokerError("player_not_found");
  const current = player as PlayerProfile;

  let inserted: PokerHandObservation | null = null;
  if (params.observation) {
    const obs = params.observation;
    const { data, error } = await supabase
      .from("poker_hand_observations")
      .insert({
        user_id: userId,
        player_id: playerId,
        session_id: obs.session_id,
        street: obs.street,
        position: obs.position,
        action_tags: obs.action_tags,
        sizing_bucket: obs.sizing_bucket,
        showdown_cards: obs.showdown_cards,
        outcome_tag: obs.outcome_tag,
        raw_note: obs.raw_note,
        stakes_label: obs.stakes_label,
        straddle: obs.straddle,
        board_texture: obs.board_texture,
        pot_type: obs.pot_type,
        multiway: obs.multiway,
      })
      .select()
      .single();
    if (error || !data) return dbFailure(route, "insert observation", error);
    inserted = data as PokerHandObservation;
  }

  // Recount instead of read-modify-write so concurrent submits never lose a hand.
  const { count, error: countErr } = await supabase
    .from("poker_hand_observations")
    .select("id", { count: "exact", head: true })
    .eq("player_id", playerId)
    .eq("user_id", userId);
  if (countErr) return dbFailure(route, "count observations", countErr);
  const sampleCount = count ?? 0;

  const { data: recentRows, error: recentErr } = await supabase
    .from("poker_hand_observations")
    .select(OBSERVATION_COLUMNS)
    .eq("player_id", playerId)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(STATS_WINDOW);
  if (recentErr) return dbFailure(route, "load observations", recentErr);
  const recent = (recentRows ?? []) as unknown as PokerHandObservation[];
  const stats = aggregateStats(recent);

  const started = Date.now();
  const result = await generateAdvice({
    config: getGeminiConfig(),
    input: {
      profile: {
        archetype_tag: current.archetype_tag,
        color_code: current.color_code,
        leak_summary: current.leak_summary,
        exploit_summary: current.exploit_summary,
      },
      stats,
      sampleCount,
      recent,
      latest: inserted,
    },
  });
  logPokerAi({
    route,
    requestId,
    source: result.source,
    code: result.errorCode,
    status: result.status,
    latencyMs: Date.now() - started,
  });

  const confidence = confidenceFor(sampleCount);
  const { advice } = result;

  const { data: adviceRow, error: adviceErr } = await supabase
    .from("poker_exploit_advice")
    .insert({
      user_id: userId,
      player_id: playerId,
      observation_id: inserted?.id ?? null,
      source: result.source,
      model: result.model,
      prompt_version: result.source === "gemini" ? PROMPT_VERSION : "rules-v1",
      archetype_tag: advice.archetype_tag,
      color_code: advice.color_code,
      confidence,
      drift_warning: advice.drift_warning,
      sample_count: sampleCount,
      advice: {
        leak_summary: advice.leak_summary,
        exploit_summary: advice.exploit_summary,
        preflop: advice.preflop,
        postflop: advice.postflop,
        sizing: advice.sizing,
        avoid: advice.avoid,
      },
      error_code: result.errorCode,
    })
    .select()
    .single();
  if (adviceErr || !adviceRow) return dbFailure(route, "insert advice", adviceErr);

  // A transient AI failure must not overwrite an AI-built snapshot with the
  // generic rules text; stats and sample counts still update.
  const keepAiSnapshot =
    result.source === "rules" && current.last_advice_source === "gemini";
  const now = new Date().toISOString();
  const { data: updated, error: updateErr } = await supabase
    .from("poker_players")
    .update({
      ...(keepAiSnapshot
        ? {}
        : {
            archetype_tag: advice.archetype_tag,
            color_code: advice.color_code,
            leak_summary: advice.leak_summary,
            exploit_summary: advice.exploit_summary,
            drift_warning: advice.drift_warning,
            last_advice_source: result.source,
          }),
      // Behavior-only profiles: clear any legacy appearance tags (migration
      // 004 rejects updates that keep them).
      appearance_tags: [],
      sample_count: sampleCount,
      stats,
      confidence,
      last_analyzed_at: now,
      updated_at: now,
    })
    .eq("id", playerId)
    .eq("user_id", userId)
    .select()
    .single();
  if (updateErr || !updated) return dbFailure(route, "update player", updateErr);

  const body: PokerAdviceResponse = {
    player: updated as PlayerProfile,
    observation: inserted,
    advice: adviceRow as ExploitAdvice,
    source: result.source,
    error_code: result.errorCode,
  };
  return NextResponse.json(body);
}
