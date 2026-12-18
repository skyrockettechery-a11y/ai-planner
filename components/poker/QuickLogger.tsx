"use client";

import { useState } from "react";
import { CardPicker } from "@/components/poker/CardPicker";
import { ChipGroup, toOptions } from "@/components/poker/ChipGroup";
import {
  POKER_ACTION_TAGS,
  POKER_BOARD_TEXTURES,
  POKER_OUTCOME_TAGS,
  POKER_POSITIONS,
  POKER_POT_TYPES,
  POKER_SIZING_BUCKETS,
  POKER_STAKES_PRESETS,
  POKER_STRADDLE_OPTIONS,
  POKER_STREETS,
  RAW_NOTE_MAX_LENGTH,
  type BoardTexture,
  type PokerSizingBucket,
  type PokerStraddle,
  type PokerStreet,
  type PotType,
} from "@/types/poker";

/** Observation fields sent to /api/poker/analyze (player id added by caller). */
export interface QuickLogPayload {
  street: PokerStreet;
  position: string;
  action_tags: string[];
  sizing_bucket: PokerSizingBucket;
  board_texture: BoardTexture;
  pot_type: PotType;
  multiway: boolean;
  outcome_tag: string;
  showdown_cards: string | null;
  raw_note: string | null;
  stakes_label: string;
  straddle: PokerStraddle;
}

interface QuickLoggerProps {
  stakesLabel: string;
  straddle: PokerStraddle;
  onTableChange: (patch: { stakesLabel?: string; straddle?: PokerStraddle }) => void;
  canSubmit: boolean;
  submitting: boolean;
  /** Resolves true when saved, so the form resets. */
  onSubmit: (payload: QuickLogPayload) => Promise<boolean>;
}

const toggleSingle = <T extends string>(current: T | "", value: T): T | "" =>
  current === value ? "" : value;

export function QuickLogger({
  stakesLabel,
  straddle,
  onTableChange,
  canSubmit,
  submitting,
  onSubmit,
}: QuickLoggerProps) {
  const [street, setStreet] = useState<PokerStreet>("preflop");
  const [position, setPosition] = useState<string>("CO");
  const [actionTags, setActionTags] = useState<string[]>([]);
  const [sizing, setSizing] = useState<PokerSizingBucket>("");
  const [board, setBoard] = useState<BoardTexture>("");
  const [potType, setPotType] = useState<PotType>("");
  const [multiway, setMultiway] = useState(false);
  const [outcome, setOutcome] = useState("");
  const [cards, setCards] = useState<string[]>([]);
  const [note, setNote] = useState("");

  const noteLength = Array.from(note).length;
  const noteTooLong = noteLength > RAW_NOTE_MAX_LENGTH;

  const submit = async () => {
    const saved = await onSubmit({
      street,
      position,
      action_tags: actionTags,
      sizing_bucket: sizing,
      board_texture: street === "preflop" ? "" : board,
      pot_type: potType,
      multiway,
      outcome_tag: outcome,
      showdown_cards: cards.length > 0 ? cards.join("") : null,
      raw_note: note.trim() || null,
      stakes_label: stakesLabel,
      straddle,
    });
    if (saved) {
      setActionTags([]);
      setSizing("");
      setBoard("");
      setOutcome("");
      setCards([]);
      setNote("");
      setMultiway(false);
    }
  };

  return (
    <section className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
      <div className="text-sm font-semibold text-zinc-900">快速录入代表性手牌（免键盘点选）</div>

      <div className="grid gap-2 rounded-xl bg-zinc-50 p-2.5">
        <ChipGroup
          label="级别（盲注）"
          options={toOptions(POKER_STAKES_PRESETS)}
          selected={[stakesLabel]}
          onToggle={(value) => onTableChange({ stakesLabel: value })}
        />
        <ChipGroup
          label="Straddle"
          options={POKER_STRADDLE_OPTIONS}
          selected={[straddle]}
          onToggle={(value) => onTableChange({ straddle: value })}
        />
      </div>

      <ChipGroup
        label="① 街数"
        options={POKER_STREETS}
        selected={[street]}
        onToggle={setStreet}
        columns={4}
      />
      <ChipGroup
        label="② 位置"
        options={toOptions(POKER_POSITIONS)}
        selected={[position]}
        onToggle={setPosition}
      />
      <ChipGroup
        label="③ 动作标签（可多选）"
        options={toOptions(POKER_ACTION_TAGS)}
        selected={actionTags}
        tone="emerald"
        onToggle={(tag) =>
          setActionTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]))
        }
      />
      <ChipGroup
        label="④ 下注尺度"
        options={POKER_SIZING_BUCKETS}
        selected={[sizing]}
        tone="sky"
        onToggle={(value) => setSizing((current) => toggleSingle(current, value))}
      />
      {street !== "preflop" && (
        <ChipGroup
          label="⑤ 牌面结构"
          options={POKER_BOARD_TEXTURES}
          selected={[board]}
          tone="violet"
          onToggle={(value) => setBoard((current) => toggleSingle(current, value))}
        />
      )}
      <div className="space-y-1">
        <ChipGroup
          label="⑥ 底池类型"
          options={POKER_POT_TYPES}
          selected={[potType]}
          tone="amber"
          onToggle={(value) => setPotType((current) => toggleSingle(current, value))}
        />
        <label className="flex items-center gap-2 pt-1 text-xs text-zinc-700">
          <input
            type="checkbox"
            checked={multiway}
            onChange={(e) => setMultiway(e.target.checked)}
            className="h-4 w-4 rounded border-zinc-300"
          />
          多人底池（3 人以上）
        </label>
      </div>
      <ChipGroup
        label="⑦ 结果 / 亮牌特征"
        options={toOptions(POKER_OUTCOME_TAGS)}
        selected={[outcome]}
        tone="rose"
        onToggle={(value) => setOutcome((current) => (current === value ? "" : value))}
      />

      <CardPicker cards={cards} onChange={setCards} />

      <div className="space-y-1">
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="可选备注（如：河牌掉 A 突然领打半池）"
          aria-describedby="poker-note-hint"
          className={`w-full rounded-xl border px-3 py-2 text-xs text-zinc-800 ${
            noteTooLong ? "border-rose-400" : "border-zinc-200"
          }`}
        />
        <p id="poker-note-hint" className="flex justify-between text-[11px] text-zinc-400">
          <span>备注只存入你的账户，不发送给 AI；请勿写真实姓名等个人信息。</span>
          <span className={noteTooLong ? "text-rose-600" : undefined}>
            {noteLength}/{RAW_NOTE_MAX_LENGTH}
          </span>
        </p>
      </div>

      <button
        type="button"
        disabled={submitting || !canSubmit || noteTooLong}
        onClick={submit}
        className="w-full rounded-xl bg-zinc-900 py-3 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-50"
      >
        {submitting ? "正在保存并更新画像…" : "⚡ 保存手牌并更新画像"}
      </button>
    </section>
  );
}
