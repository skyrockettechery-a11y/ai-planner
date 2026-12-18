"use client";

import { useState } from "react";
import { COLOR_CODE_META, type PlayerProfile } from "@/types/poker";

export const SEAT_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const ALIAS_MAX_LENGTH = 24;

interface SeatChipsProps {
  seatMap: Record<number, string>;
  players: PlayerProfile[];
  selectedSeat: number;
  onSelect: (seat: number) => void;
}

export function SeatChips({ seatMap, players, selectedSeat, onSelect }: SeatChipsProps) {
  return (
    <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
      {SEAT_NUMBERS.map((seat) => {
        const player = players.find((p) => p.id === seatMap[seat]);
        const meta = COLOR_CODE_META[player?.color_code ?? "gray"] ?? COLOR_CODE_META.gray;
        const active = selectedSeat === seat;
        return (
          <button
            key={seat}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(seat)}
            className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
              active
                ? "border-zinc-900 bg-zinc-900 text-white"
                : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${meta.dot}`} />
            <span>S{seat}</span>
            {player && <span className="max-w-[64px] truncate opacity-85">{player.display_name}</span>}
          </button>
        );
      })}
    </div>
  );
}

interface SeatAssignPanelProps {
  seat: number;
  players: PlayerProfile[];
  loading: boolean;
  creating: boolean;
  onCreate: (alias: string) => Promise<boolean>;
  onAssign: (playerId: string) => void;
}

/** Bind an existing alias to the empty seat, or create a new one. */
export function SeatAssignPanel({
  seat,
  players,
  loading,
  creating,
  onCreate,
  onAssign,
}: SeatAssignPanelProps) {
  const [alias, setAlias] = useState("");
  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();
  const filtered = q
    ? players.filter(
        (p) =>
          p.display_name.toLowerCase().includes(q) ||
          p.archetype_tag.toLowerCase().includes(q) ||
          p.venue.toLowerCase().includes(q),
      )
    : players;

  const create = async () => {
    if (!alias.trim()) return;
    if (await onCreate(alias.trim())) setAlias("");
  };

  return (
    <div className="mt-3 space-y-2 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-3">
      <div className="flex gap-2">
        <input
          type="text"
          value={alias}
          maxLength={ALIAS_MAX_LENGTH}
          onChange={(e) => setAlias(e.target.value)}
          placeholder="新建代号（如 S3 Reg-A，勿填真实姓名）"
          className="min-w-0 flex-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs"
        />
        <button
          type="button"
          disabled={creating || !alias.trim()}
          onClick={create}
          className="shrink-0 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
        >
          入座 S{seat}
        </button>
      </div>
      <p className="text-[11px] text-zinc-400">
        画像只记录牌桌行为（位置、动作、尺度、牌面），不记录外貌或身份信息。
      </p>

      {players.length > 0 && (
        <div className="space-y-1.5 pt-1">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="或搜索已有档案…"
            className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs"
          />
          <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
            {filtered.slice(0, 12).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onAssign(p.id)}
                className="flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-[11px] text-zinc-700 hover:bg-zinc-100"
              >
                <span className={`h-1.5 w-1.5 rounded-full ${(COLOR_CODE_META[p.color_code] ?? COLOR_CODE_META.gray).dot}`} />
                {p.display_name} ({p.archetype_tag})
              </button>
            ))}
          </div>
        </div>
      )}
      {loading && <p className="text-[11px] text-zinc-400">正在读取档案…</p>}
    </div>
  );
}
