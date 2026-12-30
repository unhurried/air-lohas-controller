import type { AirconReservation, AirconState } from "./aircon-types";
import { nextUpdatedAt } from "./aircon-update";

export function getJstDateTime(now: Date): { date: string; time: string } {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const parts = formatter.formatToParts(now);
  const map = new Map(parts.map((part) => [part.type, part.value]));
  const date = `${map.get("year")}-${map.get("month")}-${map.get("day")}`;
  const time = `${map.get("hour")}:${map.get("minute")}`;

  return { date, time };
}

/**
 * 予約の追加時・時刻変更時に、次にその時刻が来たときから適用されるようにする。
 * 今日の時刻を過ぎていれば適用済みとして扱い、保存直後の Cron で適用されるのを防ぐ。
 * これから来る時刻なら、変更前の時刻で適用済みでも今日もう一度適用できるようにする。
 */
export function rescheduleReservation(
  reservation: AirconReservation,
  now: Date,
): AirconReservation {
  const { date: today, time: nowTime } = getJstDateTime(now);

  return {
    ...reservation,
    lastAppliedDate: reservation.time < nowTime ? today : undefined,
  };
}

export type CronApplication = {
  nextState: AirconState;
  applied: AirconReservation;
  dueCount: number;
};

/**
 * Pure decision logic for the Cloudflare Workers cron trigger (see worker.mjs).
 * Given the current state and "now", determines which reservation (if any) is due
 * and returns the updated state to persist. Kept free of KV/Cloudflare APIs so it
 * can run identically in the worker and in unit tests.
 */
export function applyDueReservation(
  state: AirconState,
  now: Date,
): CronApplication | null {
  const { date: today, time: nowTime } = getJstDateTime(now);

  const dueReservations = state.reservations.filter(
    (reservation) =>
      reservation.enabled &&
      reservation.time <= nowTime &&
      reservation.lastAppliedDate !== today,
  );

  if (dueReservations.length === 0) {
    return null;
  }

  const applied = [...dueReservations].sort((a, b) =>
    a.time.localeCompare(b.time),
  )[dueReservations.length - 1];

  const nextReservations = state.reservations.map((reservation) => {
    if (dueReservations.some((due) => due.id === reservation.id)) {
      return {
        ...reservation,
        lastAppliedDate: today,
      };
    }

    return reservation;
  });

  const nextState: AirconState = {
    currentSettings: {
      ...applied.settings,
      updatedAt: nextUpdatedAt(state.currentSettings.updatedAt, now),
    },
    reservations: nextReservations,
  };

  return { nextState, applied, dueCount: dueReservations.length };
}
