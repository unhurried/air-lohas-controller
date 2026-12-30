import type { AirconMode } from "@/lib/aircon-types";
import { MODE_OPTIONS } from "@/lib/aircon-mode";
import { ModeIcon } from "@/components/aircon/mode-icon";

/** mode: 運転モードの色を使う（温度の枠の中） / neutral: 色を使わない（予約） */
type ModeButtonGroupVariant = "mode" | "neutral";

type ModeButtonGroupProps = {
  value: AirconMode;
  variant: ModeButtonGroupVariant;
  onChange: (mode: AirconMode) => void;
};

const STYLES: Record<
  ModeButtonGroupVariant,
  { group: string; button: string; selected: string; unselected: string; icon: string }
> = {
  mode: {
    group: "bg-mode-ink/8",
    button: "pc:h-12 pc:text-[15px]",
    selected: "bg-mode-solid font-semibold text-on-mode",
    unselected: "hover:bg-mode-ink/9",
    icon: "size-[15px] pc:size-[18px]",
  },
  neutral: {
    group: "bg-soft",
    button: "",
    selected: "bg-text font-semibold text-surface",
    unselected: "hover:bg-line",
    icon: "size-[15px]",
  },
};

export function ModeButtonGroup({ value, variant, onChange }: ModeButtonGroupProps) {
  const styles = STYLES[variant];

  return (
    <div
      role="group"
      aria-label="動作モード"
      className={`grid grid-cols-4 gap-0.5 rounded-[14px] p-[3px] ${styles.group}`}
    >
      {MODE_OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          aria-pressed={value === option.value}
          className={`flex h-10 items-center justify-center gap-1 rounded-[11px] text-[13px] ${styles.button} ${
            value === option.value ? styles.selected : styles.unselected
          }`}
        >
          <ModeIcon mode={option.value} className={styles.icon} />
          {option.label}
        </button>
      ))}
    </div>
  );
}
