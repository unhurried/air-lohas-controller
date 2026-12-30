import type { AirconSettings } from "./aircon-types";
import { getModeLabel } from "./aircon-mode";

/** 部屋の温度補正を符号付きで表す（例: +1、−2、±0）。 */
export function formatRoomOffset(offset: number): string {
  if (offset > 0) return `+${offset}`;
  if (offset < 0) return `−${-offset}`;
  return "±0";
}

/** 予約の見出しに出す設定の要約（例: 暖房 23℃）。停止中は温度を出さない。 */
export function formatSettingsSummary(settings: AirconSettings): string {
  const label = getModeLabel(settings.mode);
  return settings.mode === "-" ? label : `${label} ${settings.baseTemperature}℃`;
}
