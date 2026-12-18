"use client";

export interface ChipOption<T extends string> {
  value: T;
  label: string;
}

const TONES = {
  zinc: "border-zinc-900 bg-zinc-900 text-white",
  emerald: "border-emerald-600 bg-emerald-600 text-white",
  sky: "border-sky-600 bg-sky-600 text-white",
  rose: "border-rose-600 bg-rose-600 text-white",
  amber: "border-amber-600 bg-amber-600 text-white",
  violet: "border-violet-600 bg-violet-600 text-white",
} as const;

interface ChipGroupProps<T extends string> {
  label: string;
  options: readonly ChipOption<T>[];
  /** Selected values; single-select groups pass one value or none. */
  selected: readonly T[];
  onToggle: (value: T) => void;
  tone?: keyof typeof TONES;
  columns?: number;
}

/** One-thumb chip selector used throughout the table logger. */
export function ChipGroup<T extends string>({
  label,
  options,
  selected,
  onToggle,
  tone = "zinc",
  columns,
}: ChipGroupProps<T>) {
  return (
    <div className="space-y-1">
      <div className="text-[11px] font-medium text-zinc-500">{label}</div>
      <div
        className={columns ? "grid gap-1.5" : "flex flex-wrap gap-1.5"}
        style={columns ? { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } : undefined}
      >
        {options.map((option) => {
          const active = selected.includes(option.value);
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              onClick={() => onToggle(option.value)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                active ? TONES[tone] : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100"
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Wraps plain strings as chip options. */
export function toOptions<T extends string>(values: readonly T[]): ChipOption<T>[] {
  return values.map((value) => ({ value, label: value }));
}
