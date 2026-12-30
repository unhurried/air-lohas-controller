import {
  MAX_ROOM_OFFSET,
  MIN_ROOM_OFFSET,
  ROOM_NAMES,
  type RoomName,
} from "@/lib/aircon-types";
import { formatRoomOffset } from "@/lib/aircon-format";
import { StepButton } from "@/components/aircon/step-button";

/** home: 画面の高さに合わせて行を広げ、1画面に収める / compact: 行の高さを固定する（予約） */
type RoomTemperatureListVariant = "home" | "compact";

type RoomTemperatureListProps = {
  baseTemperature: number;
  offsets: Record<RoomName, number>;
  variant: RoomTemperatureListVariant;
  onChange: (room: RoomName, offset: number) => void;
};

// 206px は部屋の一覧以外（見出し・温度の枠・余白）の高さの合計
const ROW_CLASS_NAMES: Record<RoomTemperatureListVariant, string> = {
  home: "h-[clamp(44px,calc((100dvh-206px)/8),58px)] pc:h-[58px] pc:text-[15px]",
  compact: "h-[46px]",
};

export function RoomTemperatureList({
  baseTemperature,
  offsets,
  variant,
  onChange,
}: RoomTemperatureListProps) {
  return (
    <ul aria-label="部屋ごとの温度" className="divide-y divide-line">
      {ROOM_NAMES.map((room) => {
        const offset = offsets[room];

        return (
          <li
            key={room}
            aria-label={room}
            className={`flex items-center ${ROW_CLASS_NAMES[variant]}`}
          >
            <span className="flex-1">{room}</span>
            <span className="mr-5 text-lg font-medium tracking-tight tabular-nums pc:mr-7">
              {baseTemperature + offset}℃
            </span>
            <StepButton
              direction="down"
              label={`${room}を下げる`}
              disabled={offset <= MIN_ROOM_OFFSET}
              onClick={() => onChange(room, offset - 1)}
            />
            <span
              className={`w-[26px] text-center text-[13px] tabular-nums ${
                offset === 0 ? "text-sub" : "font-semibold"
              }`}
            >
              {formatRoomOffset(offset)}
            </span>
            <StepButton
              direction="up"
              label={`${room}を上げる`}
              disabled={offset >= MAX_ROOM_OFFSET}
              onClick={() => onChange(room, offset + 1)}
            />
          </li>
        );
      })}
    </ul>
  );
}
