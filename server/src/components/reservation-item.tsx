import {
  MAX_TEMPERATURE,
  MIN_TEMPERATURE,
  type AirconMode,
  type AirconReservation,
  type RoomName,
} from "@/lib/aircon-types";
import { formatSettingsSummary } from "@/lib/aircon-format";
import { Icon } from "@/components/icon";
import { ModeButtonGroup } from "@/components/aircon/mode-button-group";
import { ModeIcon } from "@/components/aircon/mode-icon";
import { RoomTemperatureList } from "@/components/aircon/room-temperature-list";
import { StepButton } from "@/components/aircon/step-button";
import { TimeField } from "@/components/time-field";
import { ToggleSwitch } from "@/components/toggle-switch";

type ReservationItemProps = {
  reservation: AirconReservation;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onEnabledChange: (enabled: boolean) => void;
  onTimeChange: (time: string) => void;
  onModeChange: (mode: AirconMode) => void;
  onBaseTemperatureChange: (baseTemperature: number) => void;
  onRoomOffsetChange: (room: RoomName, offset: number) => void;
  onDelete: () => void;
};

export function ReservationItem({
  reservation,
  isExpanded,
  onToggleExpand,
  onEnabledChange,
  onTimeChange,
  onModeChange,
  onBaseTemperatureChange,
  onRoomOffsetChange,
  onDelete,
}: ReservationItemProps) {
  const { time, enabled, settings } = reservation;
  const dimmed = enabled ? "" : "opacity-50";

  return (
    <div data-testid="reservation" className="rounded-2xl bg-surface">
      <div className="flex items-center pr-2.5 pc:pr-4">
        <button
          type="button"
          onClick={onToggleExpand}
          aria-expanded={isExpanded}
          className="flex h-[54px] flex-1 items-center gap-2.5 pl-3.5 text-left pc:h-[60px] pc:gap-3.5 pc:pl-[22px]"
        >
          <span
            className={`min-w-[58px] text-[21px] font-medium tracking-tight tabular-nums ${dimmed}`}
          >
            {time}
          </span>
          <span
            className={`flex items-center gap-1 text-[13px] text-sub pc:text-sm ${dimmed}`}
          >
            <ModeIcon mode={settings.mode} className="size-[15px]" />
            {formatSettingsSummary(settings)}
          </span>
          <Icon
            name="down"
            className={`size-4 text-sub transition-transform ${isExpanded ? "rotate-180" : ""}`}
          />
        </button>
        <ToggleSwitch
          label={`${time}の予約を有効にする`}
          checked={enabled}
          onChange={onEnabledChange}
        />
      </div>

      {isExpanded && (
        <div className="px-2.5 pb-2 pc:grid pc:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] pc:gap-x-7 pc:px-[18px] pc:pt-1 pc:pb-3.5">
          <div>
            <ModeButtonGroup
              variant="neutral"
              value={settings.mode}
              onChange={onModeChange}
            />
            <div className="mt-0.5 flex h-[50px] items-center justify-between pl-1 pc:h-14">
              予約時刻
              <TimeField label="予約時刻" value={time} onChange={onTimeChange} />
            </div>
            <div className="flex h-[50px] items-center justify-between pl-1 pc:h-14">
              基準温度
              <div className="flex items-center">
                <StepButton
                  direction="down"
                  label="基準温度を下げる"
                  disabled={settings.baseTemperature <= MIN_TEMPERATURE}
                  onClick={() => onBaseTemperatureChange(settings.baseTemperature - 1)}
                />
                <span
                  data-testid="reservation-base-temperature"
                  className="w-16 text-center text-xl font-medium tracking-tight tabular-nums"
                >
                  {settings.baseTemperature}℃
                </span>
                <StepButton
                  direction="up"
                  label="基準温度を上げる"
                  disabled={settings.baseTemperature >= MAX_TEMPERATURE}
                  onClick={() => onBaseTemperatureChange(settings.baseTemperature + 1)}
                />
              </div>
            </div>
          </div>

          <div className="border-t border-line pl-1 pc:col-start-2 pc:row-span-2 pc:row-start-1 pc:border-t-0 pc:pl-0">
            <RoomTemperatureList
              variant="compact"
              baseTemperature={settings.baseTemperature}
              offsets={settings.roomOffsets}
              onChange={onRoomOffsetChange}
            />
          </div>

          <button
            type="button"
            onClick={onDelete}
            className="flex h-11 items-center gap-1.5 px-1 text-[13px] text-danger pc:self-end pc:justify-self-start"
          >
            <Icon name="trash" />
            この予約を削除
          </button>
        </div>
      )}
    </div>
  );
}
