import type { AirconSettings, CurrentAirconSettings } from "./aircon-types";
import { normalizeSettings } from "./aircon-normalize";

// 現在設定の更新判定（純粋関数）。updatedAt は更新日時であると同時に、
// 外部クライアントが「前回見た設定から変わったか」を判定する版としても使う。

export type SettingsUpdateResult = {
  /** false の場合は競合のため保存しておらず、currentSettings は既存の設定。 */
  saved: boolean;
  currentSettings: CurrentAirconSettings;
};

/**
 * 次の updatedAt を返す。同一ミリ秒内の連続更新や時計の後退があっても
 * 版として区別できるよう、必ず previous より後の時刻にする。
 */
export function nextUpdatedAt(previous: string, now: Date): string {
  return new Date(
    Math.max(now.getTime(), Date.parse(previous) + 1),
  ).toISOString();
}

/**
 * 現在設定へ next を適用する。expectedUpdatedAt を渡した場合は、現在の
 * updatedAt と一致するときだけ更新する（読み取り後に入った他者の更新を守る）。
 */
export function updateCurrentSettings(
  current: CurrentAirconSettings,
  next: AirconSettings,
  now: Date,
  expectedUpdatedAt?: string,
): SettingsUpdateResult {
  if (
    expectedUpdatedAt !== undefined &&
    expectedUpdatedAt !== current.updatedAt
  ) {
    return { saved: false, currentSettings: current };
  }

  return {
    saved: true,
    currentSettings: {
      ...normalizeSettings(next),
      updatedAt: nextUpdatedAt(current.updatedAt, now),
    },
  };
}
