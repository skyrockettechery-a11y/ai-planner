"use client";

import { useEffect, useMemo, useState } from "react";
import { PlayerProfileCard } from "@/components/poker/PlayerProfileCard";
import { QuickLogger, type QuickLogPayload } from "@/components/poker/QuickLogger";
import { SeatAssignPanel, SeatChips } from "@/components/poker/SeatPicker";
import { usePokerTablePrefs } from "@/hooks/usePokerTablePrefs";
import { POKER_AI_ERROR_MESSAGES, describePokerApiError } from "@/lib/poker/messages";
import { createClient } from "@/lib/supabase/client";
import type { ExploitAdvice, PlayerProfile, PokerAdviceResponse } from "@/types/poker";

interface PokerTableAnalyzerProps {
  userId: string | null;
  /** Switches to the handbook tab, focused on a section. */
  onOpenHandbook?: (sectionId: string) => void;
}

type Feedback = { tone: "ok" | "warn" | "error"; text: string } | null;

const FEEDBACK_STYLES = {
  ok: "bg-emerald-50 text-emerald-800",
  warn: "bg-amber-50 text-amber-900",
  error: "bg-rose-50 text-rose-800",
} as const;

/**
 * Poker table analyzer (Mission 13): seat map, behavior-only player
 * profiles, one-thumb hand logger and structured exploit advice. Players and
 * advice history are read under RLS; profile updates go through
 * /api/poker/*, which alone talks to the AI provider.
 */
export function PokerTableAnalyzer({ userId, onOpenHandbook }: PokerTableAnalyzerProps) {
  const supabase = useMemo(() => (userId ? createClient() : null), [userId]);
  const { prefs, updatePrefs } = usePokerTablePrefs();

  const [players, setPlayers] = useState<PlayerProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [seatMap, setSeatMap] = useState<Record<number, string>>({});
  const [selectedSeat, setSelectedSeat] = useState(1);
  const [adviceByPlayer, setAdviceByPlayer] = useState<Record<string, ExploitAdvice | null>>({});
  const [creating, setCreating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);

  const currentPlayer = players.find((p) => p.id === seatMap[selectedSeat]) ?? null;
  const currentPlayerId = currentPlayer?.id ?? null;
  const adviceLoaded = currentPlayerId ? currentPlayerId in adviceByPlayer : true;

  useEffect(() => {
    if (!supabase || !userId) return;
    // State is set only from the async result; `active` drops stale results.
    let active = true;
    void supabase
      .from("poker_players")
      .select("*")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false })
      .then(({ data, error }) => {
        if (!active) return;
        if (!error && data) setPlayers(data as PlayerProfile[]);
        if (error) setFeedback({ tone: "error", text: "读取玩家档案失败，请确认已执行 003/004 迁移。" });
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [supabase, userId]);

  useEffect(() => {
    if (!supabase || !currentPlayerId || adviceLoaded) return;
    let active = true;
    void supabase
      .from("poker_exploit_advice")
      .select("*")
      .eq("player_id", currentPlayerId)
      .order("created_at", { ascending: false })
      .limit(1)
      .then(({ data }) => {
        if (!active) return;
        // A missing table (004 not applied) just means no advice history yet.
        const latest = (data?.[0] as ExploitAdvice | undefined) ?? null;
        setAdviceByPlayer((prev) => ({ ...prev, [currentPlayerId]: latest }));
      });
    return () => {
      active = false;
    };
  }, [supabase, currentPlayerId, adviceLoaded]);

  const applyResponse = (data: PokerAdviceResponse) => {
    setPlayers((prev) => prev.map((p) => (p.id === data.player.id ? data.player : p)));
    setAdviceByPlayer((prev) => ({ ...prev, [data.player.id]: data.advice }));
    if (data.source === "gemini") {
      setFeedback({ tone: "ok", text: `已更新 ${data.player.display_name} 的 AI 画像（${data.player.sample_count} 手）。` });
    } else {
      const reason = data.error_code ? POKER_AI_ERROR_MESSAGES[data.error_code] : "AI 不可用";
      setFeedback({ tone: "warn", text: `${reason}，已用规则生成建议（${data.player.sample_count} 手）。` });
    }
  };

  const callApi = async (path: string, body: unknown): Promise<boolean> => {
    setFeedback(null);
    try {
      const res = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data: unknown = await res.json().catch(() => null);
      if (!res.ok || !data) {
        setFeedback({ tone: "error", text: describePokerApiError(data) });
        return false;
      }
      applyResponse(data as PokerAdviceResponse);
      return true;
    } catch {
      setFeedback({ tone: "error", text: "网络错误，请检查连接后重试。" });
      return false;
    }
  };

  const handleCreate = async (alias: string): Promise<boolean> => {
    if (!supabase || !userId) return false;
    setCreating(true);
    setFeedback(null);
    const { data, error } = await supabase
      .from("poker_players")
      .insert({
        user_id: userId,
        venue: prefs.venue.trim(),
        stakes_seen: prefs.stakesLabel,
        display_name: alias,
      })
      .select()
      .single();
    setCreating(false);
    if (error || !data) {
      setFeedback({ tone: "error", text: "创建玩家失败，请稍后重试。" });
      return false;
    }
    const created = data as PlayerProfile;
    setPlayers((prev) => [created, ...prev]);
    setAdviceByPlayer((prev) => ({ ...prev, [created.id]: null }));
    setSeatMap((prev) => ({ ...prev, [selectedSeat]: created.id }));
    setFeedback({ tone: "ok", text: `已将 ${created.display_name} 绑定到 S${selectedSeat}` });
    return true;
  };

  const handleSubmit = async (payload: QuickLogPayload): Promise<boolean> => {
    if (!currentPlayer) {
      setFeedback({ tone: "error", text: "请先为当前座位绑定或新建一位玩家。" });
      return false;
    }
    setSubmitting(true);
    const ok = await callApi("/api/poker/analyze", { player_id: currentPlayer.id, ...payload });
    setSubmitting(false);
    return ok;
  };

  const handleRegenerate = async () => {
    if (!currentPlayer) return;
    setRegenerating(true);
    await callApi("/api/poker/advice", { player_id: currentPlayer.id });
    setRegenerating(false);
  };

  if (!userId) {
    return (
      <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
        <p className="text-sm font-medium text-zinc-900">请先登录以启用云端牌桌分析器</p>
        <p className="mt-1 text-xs text-zinc-500">
          登录后玩家画像与手牌记录保存在你的账户中，并由服务器生成针对性打法建议。
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="text-sm font-semibold text-zinc-900">
            牌桌座位速选 · {prefs.stakesLabel}
            {prefs.straddle && prefs.straddle !== "none" ? " + Straddle" : ""}
          </div>
          <input
            type="text"
            value={prefs.venue}
            maxLength={40}
            onChange={(e) => updatePrefs({ venue: e.target.value })}
            placeholder="场馆（可选）"
            aria-label="场馆（可选，仅保存在本设备）"
            className="w-28 rounded-lg border border-zinc-200 px-2 py-1 text-xs text-zinc-700"
          />
        </div>

        <SeatChips
          seatMap={seatMap}
          players={players}
          selectedSeat={selectedSeat}
          onSelect={setSelectedSeat}
        />

        {currentPlayer ? (
          <PlayerProfileCard
            seat={selectedSeat}
            player={currentPlayer}
            advice={adviceByPlayer[currentPlayer.id] ?? null}
            regenerating={regenerating}
            onRegenerate={handleRegenerate}
            onUnseat={() =>
              setSeatMap((prev) => {
                const next = { ...prev };
                delete next[selectedSeat];
                return next;
              })
            }
            onOpenHandbook={onOpenHandbook ? () => onOpenHandbook("opponents") : undefined}
          />
        ) : (
          <SeatAssignPanel
            seat={selectedSeat}
            players={players}
            loading={loading}
            creating={creating}
            onCreate={handleCreate}
            onAssign={(playerId) => setSeatMap((prev) => ({ ...prev, [selectedSeat]: playerId }))}
          />
        )}
      </section>

      <QuickLogger
        stakesLabel={prefs.stakesLabel}
        straddle={prefs.straddle}
        onTableChange={updatePrefs}
        canSubmit={currentPlayer !== null}
        submitting={submitting}
        onSubmit={handleSubmit}
      />

      {feedback && (
        <p role="status" className={`rounded-lg px-3 py-2 text-xs ${FEEDBACK_STYLES[feedback.tone]}`}>
          {feedback.text}
        </p>
      )}
    </div>
  );
}
