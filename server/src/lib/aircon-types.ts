import { ROOM_NAMES } from "./rooms";

/**
 * Durable Object の単一インスタンス名。アプリ側（aircon-settings.ts）と
 * Cron（worker.mjs）の双方が同じ id を参照するために共有する。
 * cloudflare:workers に依存しない純粋モジュールに置くことで、DO クラス本体を
 * 読み込めない環境（Vitest / next dev）からも安全に import できる。
 */
export const AC_STATE_SINGLETON = "singleton";

export { ROOM_NAMES };

export const MIN_TEMPERATURE = 16;
export const MAX_TEMPERATURE = 30;
export const MIN_ROOM_OFFSET = -2;
export const MAX_ROOM_OFFSET = 2;

export type RoomName = (typeof ROOM_NAMES)[number];

export type AirconMode = "-" | "auto-save" | "heat" | "cool";

export type AirconSettings = {
  mode: AirconMode;
  baseTemperature: number;
  roomOffsets: Record<RoomName, number>;
};

export type CurrentAirconSettings = AirconSettings & {
  updatedAt: string;
};

export type AirconReservation = {
  id: string;
  time: string;
  enabled: boolean;
  settings: AirconSettings;
  lastAppliedDate?: string;
};

export type AirconState = {
  currentSettings: CurrentAirconSettings;
  reservations: AirconReservation[];
};
