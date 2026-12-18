"use client";

import { POKER_AI_ERROR_MESSAGES } from "@/lib/poker/messages";
import {
  COLOR_CODE_META,
  type AdviceLine,
  type ExploitAdvice,
  type PlayerProfile,
  type ProfileConfidence,
} from "@/types/poker";

const CONFIDENCE_LABEL: Record<ProfileConfidence, string> = {
  low: "置信度低",
  medium: "置信度中",
  high: "置信度高",
};

interface PlayerProfileCardProps {
  seat: number;
  player: PlayerProfile;
  advice: ExploitAdvice | null;
  regenerating: boolean;
  onRegenerate: () => void;
  onUnseat: () => void;
  onOpenHandbook?: () => void;
}

function AdviceGroup({ title, lines }: { title: string; lines: AdviceLine[] }) {
  if (lines.length === 0) return null;
  return (
    <div className="space-y-1">
      <div className="text-[11px] font-semibold text-zinc-500">{title}</div>
      <ul className="space-y-1">
        {lines.map((line, i) => (
          <li key={i} className="rounded-lg bg-white px-2.5 py-1.5 text-xs leading-relaxed text-zinc-700">
            <span className="font-medium text-zinc-900">{line.situation}</span>
            {" → "}
            <span className="font-semibold text-emerald-700">{line.action}</span>
            {line.reason && <span className="block text-[11px] text-zinc-500">{line.reason}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PlayerProfileCard({
  seat,
  player,
  advice,
  regenerating,
  onRegenerate,
  onUnseat,
  onOpenHandbook,
}: PlayerProfileCardProps) {
  const meta = COLOR_CODE_META[player.color_code] ?? COLOR_CODE_META.gray;
  const confidence = (player.confidence ?? "low") as ProfileConfidence;
  const body = advice?.advice;

  return (
    <div className="mt-3 space-y-2 rounded-xl border border-zinc-200 bg-zinc-50/80 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-zinc-900">
            S{seat} · {player.display_name}
          </span>
          <span className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${meta.badge}`}>
            {player.archetype_tag}
          </span>
          <span className="text-[11px] text-zinc-500">
            {player.sample_count} 手 · {CONFIDENCE_LABEL[confidence]}
          </span>
        </div>
        <button type="button" onClick={onUnseat} className="text-[11px] text-zinc-500 underline">
          换人
        </button>
      </div>

      {player.drift_warning && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-900">
          ⚠️ 打法漂移：最新手牌与历史画像冲突，建议先按待观察处理并继续记录。
        </div>
      )}

      <div className="space-y-1 text-xs leading-relaxed text-zinc-700">
        <p>
          <span className="font-semibold text-zinc-900">核心漏洞：</span>
          {player.leak_summary || "样本不足，录入代表性手牌后生成。"}
        </p>
        <p>
          <span className="font-semibold text-zinc-900">针对对策：</span>
          {player.exploit_summary || "暂按标准紧凶打法：位置优先、中等牌力控池。"}
        </p>
      </div>

      {advice && body && (
        <div className="space-y-2 border-t border-zinc-200 pt-2">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span
              className={`rounded-full px-2 py-0.5 font-medium ${
                advice.source === "gemini" ? "bg-violet-100 text-violet-800" : "bg-zinc-200 text-zinc-700"
              }`}
            >
              {advice.source === "gemini" ? "AI · Gemini" : "规则兜底"}
            </span>
            {advice.source === "rules" && advice.error_code && (
              <span className="text-zinc-500">
                （{POKER_AI_ERROR_MESSAGES[advice.error_code] ?? "AI 不可用"}）
              </span>
            )}
            <span className="text-zinc-400">
              基于 {advice.sample_count} 手 · {new Date(advice.created_at).toLocaleString()}
            </span>
          </div>
          <AdviceGroup title="翻前" lines={body.preflop ?? []} />
          <AdviceGroup title="翻后" lines={body.postflop ?? []} />
          <AdviceGroup title="下注尺度" lines={body.sizing ?? []} />
          {(body.avoid ?? []).length > 0 && (
            <div className="space-y-1">
              <div className="text-[11px] font-semibold text-zinc-500">避免</div>
              <ul className="list-inside list-disc text-xs text-rose-700">
                {body.avoid.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2 pt-1">
        <button
          type="button"
          disabled={regenerating || player.sample_count === 0}
          onClick={onRegenerate}
          className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 disabled:opacity-50"
        >
          {regenerating ? "分析中…" : "重新分析"}
        </button>
        {onOpenHandbook && (
          <button
            type="button"
            onClick={onOpenHandbook}
            className="rounded-lg px-3 py-1.5 text-xs font-medium text-zinc-600 underline"
          >
            查看手册：对手剥削表
          </button>
        )}
      </div>
    </div>
  );
}
