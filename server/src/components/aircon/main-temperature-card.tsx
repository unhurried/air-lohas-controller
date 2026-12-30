import {
  MAX_TEMPERATURE,
  MIN_TEMPERATURE,
  type AirconMode,
} from "@/lib/aircon-types";
import { Icon } from "@/components/icon";
import { ModeButtonGroup } from "@/components/aircon/mode-button-group";

type MainTemperatureCardProps = {
  mode: AirconMode;
  baseTemperature: number;
  onModeChange: (mode: AirconMode) => void;
  onBaseTemperatureChange: (baseTemperature: number) => void;
};

const stepButtonClassName =
  "grid size-[54px] shrink-0 place-items-center rounded-full bg-mode-ink/10 enabled:hover:bg-mode-ink/18 disabled:opacity-30 pc:size-16";

/** 家全体の温度と運転モード。運転モードに応じて色が変わるのはこの枠だけ。 */
export function MainTemperatureCard({
  mode,
  baseTemperature,
  onModeChange,
  onBaseTemperatureChange,
}: MainTemperatureCardProps) {
  return (
    <section
      data-mode={mode}
      aria-label="家全体の温度"
      className="rounded-[20px] bg-mode p-2 text-mode-ink transition-colors duration-500 pc:flex pc:flex-col pc:rounded-3xl pc:p-3.5"
    >
      <div className="flex items-center gap-2 pr-1 pb-1.5 pl-2.5 pc:flex-1 pc:px-[18px]">
        <p
          data-testid="base-temperature"
          className={`mr-auto flex items-start text-[72px] leading-none font-light tracking-[-0.05em] tabular-nums pc:order-1 pc:mx-auto pc:text-[136px] ${
            mode === "-" ? "opacity-45" : ""
          }`}
        >
          {baseTemperature}
          <span className="mt-[0.32em] ml-[0.15em] text-[0.26em] leading-none font-normal tracking-normal">
            ℃
          </span>
        </p>
        <button
          type="button"
          aria-label="基準温度を下げる"
          onClick={() => onBaseTemperatureChange(baseTemperature - 1)}
          disabled={baseTemperature <= MIN_TEMPERATURE}
          className={stepButtonClassName}
        >
          <Icon name="minus" className="size-[22px]" />
        </button>
        <button
          type="button"
          aria-label="基準温度を上げる"
          onClick={() => onBaseTemperatureChange(baseTemperature + 1)}
          disabled={baseTemperature >= MAX_TEMPERATURE}
          className={`${stepButtonClassName} pc:order-2`}
        >
          <Icon name="plus" className="size-[22px]" />
        </button>
      </div>

      <ModeButtonGroup variant="mode" value={mode} onChange={onModeChange} />
    </section>
  );
}
