"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  COLOR_CODE_META,
  POKER_ACTION_TAGS,
  POKER_OUTCOME_TAGS,
  POKER_POSITIONS,
  POKER_RANKS,
  POKER_SIZING_BUCKETS,
  POKER_STREETS,
  POKER_SUITS,
  type PokerPlayer,
  type PokerSizingBucket,
  type PokerStreet,
} from "@/types/poker";

interface PokerTableAnalyzerProps {
  userId: string | null;
}

const SEAT_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export function PokerTableAnalyzer({ userId }: PokerTableAnalyzerProps) {
  const supabase = useMemo(() => (userId ? createClient() : null), [userId]);

  const [players, setPlayers] = useState<PokerPlayer[]>([]);
  const [seatMap, setSeatMap] = useState<Record<number, string>>({});
  const [selectedSeat, setSelectedSeat] = useState<number>(1);
  const [venue, setVenue] = useState<string>("Woodbine");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [newPlayerName, setNewPlayerName] = useState<string>("");

  // Quick Logger state (one-thumb, zero keyboard)
  const [street, setStreet] = useState<PokerStreet>("preflop");
  const [position, setPosition] = useState<string>("CO");
  const [actionTags, setActionTags] = useState<string[]>([]);
  const [sizing, setSizing] = useState<PokerSizingBucket>("");
  const [outcomeTag, setOutcomeTag] = useState<string>("");
  const [showCardPicker, setShowCardPicker] = useState(false);
  const [selectedCards, setSelectedCards] = useState<string[]>([]);
  const [pendingRank, setPendingRank] = useState<string | null>(null);
  const [rawNote, setRawNote] = useState<string>("");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase || !userId) return;
    // State is only set from the async result, never synchronously in the
    // effect body; `active` drops results after unmount or a user change.
    let active = true;
    void supabase
      .from("poker_players")
      .select("*")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false })
      .then(({ data, error }) => {
        if (!active) return;
        if (!error && data) setPlayers(data as PokerPlayer[]);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [supabase, userId]);

  const currentPlayerId = seatMap[selectedSeat] ?? null;
  const currentPlayer = players.find((p) => p.id === currentPlayerId) ?? null;

  const filteredPlayers = players.filter((p) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      p.display_name.toLowerCase().includes(q) ||
      p.venue.toLowerCase().includes(q) ||
      p.archetype_tag.toLowerCase().includes(q)
    );
  });

  const toggleActionTag = (tag: string) => {
    setActionTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handlePickSuit = (suit: string) => {
    if (!pendingRank) return;
    const card = `${pendingRank}${suit}`;
    setSelectedCards((prev) => (prev.length >= 2 ? [card] : [...prev, card]));
    setPendingRank(null);
  };

  const handleCreatePlayer = async () => {
    if (!supabase || !userId || !newPlayerName.trim()) return;
    setFeedback(null);
    const { data, error } = await supabase
      .from("poker_players")
      .insert({
        user_id: userId,
        venue: venue.trim(),
        stakes_seen: "2/5/10",
        display_name: newPlayerName.trim(),
      })
      .select()
      .single();

    if (error || !data) {
      setFeedback(`创建玩家失败：${error?.message ?? "未知错误"}`);
      return;
    }

    const created = data as PokerPlayer;
    setPlayers((prev) => [created, ...prev]);
    setSeatMap((prev) => ({ ...prev, [selectedSeat]: created.id }));
    setNewPlayerName("");
    setFeedback(`已绑定 ${created.display_name} 到 S${selectedSeat}`);
  };

  const handleSubmitObservation = async () => {
    if (!currentPlayer) {
      setFeedback("请先为当前座位绑定或新建一位玩家。");
      return;
    }
    setSubmitting(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/poker/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          player_id: currentPlayer.id,
          street,
          position,
          action_tags: actionTags,
          sizing_bucket: sizing,
          showdown_cards: selectedCards.length > 0 ? selectedCards.join("") : null,
          outcome_tag: outcomeTag,
          raw_note: rawNote.trim() || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setFeedback(`提交失败：${data.error ?? "未知错误"}`);
        return;
      }

      if (data.player) {
        setPlayers((prev) =>
          prev.map((p) => (p.id === data.player.id ? (data.player as PokerPlayer) : p))
        );
      }

      setActionTags([]);
      setSizing("");
      setOutcomeTag("");
      setSelectedCards([]);
      setRawNote("");
      setFeedback(
        data.ai_skipped
          ? data.message
          : `已更新 ${currentPlayer.display_name} 的 AI 画像（样本数：${data.player?.sample_count ?? ""}）`
      );
    } catch (err) {
      setFeedback(`网络错误：${err instanceof Error ? err.message : "请重试"}`);
    } finally {
      setSubmitting(false);
    }
  };

  if (!userId) {
    return (
      <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
        <p className="text-sm font-medium text-zinc-900">请先登录以启用云端牌桌分析器</p>
        <p className="mt-1 text-xs text-zinc-500">
          登录后可将 Reg 玩家档案与手牌观察同步到 Supabase，并调用 Gemini AI 实时更新剥削策略。
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Seat Selector */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="text-sm font-semibold text-zinc-900">牌桌座位速选 (2/5/10)</div>
          <input
            type="text"
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            placeholder="场子如 Woodbine"
            className="w-32 rounded-lg border border-zinc-200 px-2 py-1 text-xs text-zinc-700"
          />
        </div>

        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {SEAT_NUMBERS.map((seat) => {
            const pid = seatMap[seat];
            const player = players.find((p) => p.id === pid);
            const meta = COLOR_CODE_META[player?.color_code ?? "gray"];
            const active = selectedSeat === seat;
            return (
              <button
                key={seat}
                type="button"
                onClick={() => setSelectedSeat(seat)}
                className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? "border-zinc-900 bg-zinc-900 text-white"
                    : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${meta.dot}`} />
                <span>S{seat}</span>
                {player && (
                  <span className="max-w-[64px] truncate opacity-85">
                    {player.display_name}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Active Seat Profile Card */}
        {currentPlayer ? (
          <div className="mt-3 rounded-xl border border-zinc-200 bg-zinc-50/80 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-zinc-900">
                  S{selectedSeat} · {currentPlayer.display_name}
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                    COLOR_CODE_META[currentPlayer.color_code].badge
                  }`}
                >
                  {currentPlayer.archetype_tag}
                </span>
                <span className="text-[11px] text-zinc-500">
                  {currentPlayer.sample_count} 手样本
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setSeatMap((prev) => {
                    const next = { ...prev };
                    delete next[selectedSeat];
                    return next;
                  })
                }
                className="text-[11px] text-zinc-500 underline"
              >
                换人
              </button>
            </div>

            {currentPlayer.drift_warning && (
              <div className="mt-2 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-900">
                ⚠️ 打法漂移提示：最新手牌与历史画像存在冲突，建议先降级为待重新验证。
              </div>
            )}

            <div className="mt-2 space-y-1 text-xs leading-relaxed text-zinc-700">
              <p>
                <span className="font-semibold text-zinc-900">核心漏洞：</span>
                {currentPlayer.leak_summary || "样本不足，录入代表性手牌后由 AI 生成。"}
              </p>
              <p>
                <span className="font-semibold text-zinc-900">针对对策：</span>
                {currentPlayer.exploit_summary || "暂保持标准 ABC / 低波动策略。"}
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-3 space-y-2 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-3">
            <div className="flex gap-2">
              <input
                type="text"
                value={newPlayerName}
                onChange={(e) => setNewPlayerName(e.target.value)}
                placeholder="新建 Reg 绰号（如 白人老头 T）"
                className="flex-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={handleCreatePlayer}
                className="rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white"
              >
                入座 S{selectedSeat}
              </button>
            </div>

            {players.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="或搜索已有 Reg 档案..."
                  className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs"
                />
                <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                  {filteredPlayers.slice(0, 12).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        setSeatMap((prev) => ({ ...prev, [selectedSeat]: p.id }))
                      }
                      className="flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-[11px] text-zinc-700 hover:bg-zinc-100"
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          COLOR_CODE_META[p.color_code].dot
                        }`}
                      />
                      {p.display_name} ({p.archetype_tag})
                    </button>
                  ))}
                </div>
              </div>
            )}
            {loading && <p className="text-[11px] text-zinc-400">正在读取 Reg 档案…</p>}
          </div>
        )}
      </section>

      {/* One-Thumb Quick Observation Logger */}
      <section className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
        <div className="text-sm font-semibold text-zinc-900">
          快速录入代表性手牌（免键盘点选）
        </div>

        {/* Street */}
        <div className="space-y-1">
          <div className="text-[11px] font-medium text-zinc-500">① 街数</div>
          <div className="grid grid-cols-4 gap-1.5">
            {POKER_STREETS.map((s) => (
              <button
                key={s.value}
                type="button"
                onClick={() => setStreet(s.value)}
                className={`rounded-xl border py-2 text-xs font-medium ${
                  street === s.value
                    ? "border-zinc-900 bg-zinc-900 text-white"
                    : "border-zinc-200 bg-zinc-50 text-zinc-700"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* Position */}
        <div className="space-y-1">
          <div className="text-[11px] font-medium text-zinc-500">② 位置</div>
          <div className="flex flex-wrap gap-1.5">
            {POKER_POSITIONS.map((pos) => (
              <button
                key={pos}
                type="button"
                onClick={() => setPosition(pos)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                  position === pos
                    ? "border-zinc-900 bg-zinc-900 text-white"
                    : "border-zinc-200 bg-zinc-50 text-zinc-700"
                }`}
              >
                {pos}
              </button>
            ))}
          </div>
        </div>

        {/* Action Tags */}
        <div className="space-y-1">
          <div className="text-[11px] font-medium text-zinc-500">③ 动作标签（可多选）</div>
          <div className="flex flex-wrap gap-1.5">
            {POKER_ACTION_TAGS.map((tag) => {
              const active = actionTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleActionTag(tag)}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                    active
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-zinc-200 bg-zinc-50 text-zinc-700"
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </div>

        {/* Sizing Bucket */}
        <div className="space-y-1">
          <div className="text-[11px] font-medium text-zinc-500">④ 尺度感觉</div>
          <div className="flex flex-wrap gap-1.5">
            {POKER_SIZING_BUCKETS.map((b) => (
              <button
                key={b.value}
                type="button"
                onClick={() => setSizing(sizing === b.value ? "" : b.value)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                  sizing === b.value
                    ? "border-sky-600 bg-sky-600 text-white"
                    : "border-zinc-200 bg-zinc-50 text-zinc-700"
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>
        </div>

        {/* Outcome */}
        <div className="space-y-1">
          <div className="text-[11px] font-medium text-zinc-500">⑤ 结果/亮牌特征</div>
          <div className="flex flex-wrap gap-1.5">
            {POKER_OUTCOME_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setOutcomeTag(outcomeTag === tag ? "" : tag)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                  outcomeTag === tag
                    ? "border-rose-600 bg-rose-600 text-white"
                    : "border-zinc-200 bg-zinc-50 text-zinc-700"
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>

        {/* Custom Poker Card Keypad */}
        <div className="space-y-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setShowCardPicker((v) => !v)}
              className="text-xs font-medium text-zinc-800"
            >
              🃏 扑克牌快捷点选 {selectedCards.length > 0 ? `(${selectedCards.join(" ")})` : ""}
            </button>
            {selectedCards.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCards([]);
                  setPendingRank(null);
                }}
                className="text-[11px] text-zinc-500 underline"
              >
                清空
              </button>
            )}
          </div>

          {showCardPicker && (
            <div className="space-y-1.5">
              <div className="grid grid-cols-7 gap-1">
                {POKER_RANKS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setPendingRank(r)}
                    className={`rounded border py-1 text-xs font-semibold ${
                      pendingRank === r
                        ? "border-zinc-900 bg-zinc-900 text-white"
                        : "border-zinc-200 bg-white text-zinc-800"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {POKER_SUITS.map((suit) => (
                  <button
                    key={suit}
                    type="button"
                    disabled={!pendingRank}
                    onClick={() => handlePickSuit(suit)}
                    className={`rounded border py-1.5 text-sm font-semibold disabled:opacity-40 ${
                      suit === "♥" || suit === "♦"
                        ? "border-rose-200 bg-white text-rose-600"
                        : "border-zinc-200 bg-white text-zinc-900"
                    }`}
                  >
                    {suit}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <input
          type="text"
          value={rawNote}
          onChange={(e) => setRawNote(e.target.value)}
          placeholder="可选语音/文字备注（如：河牌掉A突然领打半池）"
          className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs text-zinc-800"
        />

        <button
          type="button"
          disabled={submitting || !currentPlayer}
          onClick={handleSubmitObservation}
          className="w-full rounded-xl bg-zinc-900 py-3 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-50"
        >
          {submitting ? "正在提交并更新 AI 画像…" : "⚡ 提交并更新 AI 画像"}
        </button>

        {feedback && (
          <p className="rounded-lg bg-zinc-100 px-3 py-2 text-xs text-zinc-700">
            {feedback}
          </p>
        )}
      </section>
    </div>
  );
}
