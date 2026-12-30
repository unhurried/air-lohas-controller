import { describe, expect, it } from "vitest";
import {
  applyDueReservation,
  getJstDateTime,
  rescheduleReservation,
} from "./aircon-cron";
import { DEFAULT_SETTINGS } from "./aircon-normalize";
import type { AirconReservation, AirconState } from "./aircon-types";

function makeReservation(
  overrides: Partial<AirconReservation> & Pick<AirconReservation, "id" | "time">,
): AirconReservation {
  return {
    enabled: true,
    settings: {
      mode: "cool",
      baseTemperature: 25,
      roomOffsets: { ...DEFAULT_SETTINGS.roomOffsets },
    },
    ...overrides,
  };
}

function makeState(reservations: AirconReservation[]): AirconState {
  return {
    currentSettings: {
      mode: "-",
      baseTemperature: 22,
      roomOffsets: { ...DEFAULT_SETTINGS.roomOffsets },
      updatedAt: "1970-01-01T00:00:00.000Z",
    },
    reservations,
  };
}

// 2026-07-19T01:30:00Z is 2026-07-19 10:30 JST.
const NOW = new Date("2026-07-19T01:30:00.000Z");

describe("getJstDateTime", () => {
  it("converts UTC to JST date/time parts", () => {
    expect(getJstDateTime(NOW)).toEqual({ date: "2026-07-19", time: "10:30" });
  });
});

describe("applyDueReservation", () => {
  it("returns null when no reservation is due", () => {
    const state = makeState([makeReservation({ id: "a", time: "11:00" })]);
    expect(applyDueReservation(state, NOW)).toBeNull();
  });

  it("returns null when the due reservation is disabled", () => {
    const state = makeState([
      makeReservation({ id: "a", time: "09:00", enabled: false }),
    ]);
    expect(applyDueReservation(state, NOW)).toBeNull();
  });

  it("returns null when the reservation already applied today", () => {
    const state = makeState([
      makeReservation({ id: "a", time: "09:00", lastAppliedDate: "2026-07-19" }),
    ]);
    expect(applyDueReservation(state, NOW)).toBeNull();
  });

  it("applies a reservation whose time already passed but was applied on a previous day", () => {
    const state = makeState([
      makeReservation({ id: "a", time: "09:00", lastAppliedDate: "2026-07-18" }),
    ]);
    const result = applyDueReservation(state, NOW);
    expect(result?.applied.id).toBe("a");
    expect(result?.nextState.reservations[0].lastAppliedDate).toBe("2026-07-19");
  });

  it("picks the latest of multiple due reservations and marks all of them applied", () => {
    const state = makeState([
      makeReservation({ id: "early", time: "08:00" }),
      makeReservation({ id: "late", time: "10:00" }),
    ]);
    const result = applyDueReservation(state, NOW);

    expect(result?.applied.id).toBe("late");
    expect(result?.dueCount).toBe(2);
    expect(
      result?.nextState.reservations.every(
        (reservation) => reservation.lastAppliedDate === "2026-07-19",
      ),
    ).toBe(true);
  });

  it("ignores reservations scheduled later today", () => {
    const state = makeState([makeReservation({ id: "a", time: "23:00" })]);
    expect(applyDueReservation(state, NOW)).toBeNull();
  });

  it("carries the applied reservation's settings into currentSettings with a fresh updatedAt", () => {
    const state = makeState([
      makeReservation({
        id: "a",
        time: "09:00",
        settings: {
          mode: "heat",
          baseTemperature: 20,
          roomOffsets: { ...DEFAULT_SETTINGS.roomOffsets },
        },
      }),
    ]);

    const result = applyDueReservation(state, NOW);

    expect(result?.nextState.currentSettings).toMatchObject({
      mode: "heat",
      baseTemperature: 20,
    });
    expect(result?.nextState.currentSettings.updatedAt).toBe(NOW.toISOString());
  });

  it("advances updatedAt even when the settings were saved at the same instant", () => {
    const state = makeState([makeReservation({ id: "a", time: "09:00" })]);
    state.currentSettings.updatedAt = NOW.toISOString();

    expect(applyDueReservation(state, NOW)?.nextState.currentSettings.updatedAt).toBe(
      "2026-07-19T01:30:00.001Z",
    );
  });
});

describe("rescheduleReservation", () => {
  it("does not apply a reservation until tomorrow when its time has already passed", () => {
    const reservation = rescheduleReservation(
      makeReservation({ id: "a", time: "10:29" }),
      NOW,
    );

    expect(reservation.lastAppliedDate).toBe("2026-07-19");
    expect(applyDueReservation(makeState([reservation]), NOW)).toBeNull();
    // 翌日の 10:29 JST
    expect(
      applyDueReservation(
        makeState([reservation]),
        new Date("2026-07-20T01:29:00.000Z"),
      )?.applied.id,
    ).toBe("a");
  });

  it("still applies a reservation set to the current minute", () => {
    const reservation = rescheduleReservation(
      makeReservation({ id: "a", time: "10:30" }),
      NOW,
    );

    expect(reservation.lastAppliedDate).toBeUndefined();
    expect(applyDueReservation(makeState([reservation]), NOW)?.applied.id).toBe("a");
  });

  it("applies today when an already applied reservation is moved to a later time", () => {
    const reservation = rescheduleReservation(
      makeReservation({ id: "a", time: "22:30", lastAppliedDate: "2026-07-19" }),
      NOW,
    );

    expect(reservation.lastAppliedDate).toBeUndefined();
    expect(applyDueReservation(makeState([reservation]), NOW)).toBeNull();
    // 当日の 22:30 JST
    expect(
      applyDueReservation(
        makeState([reservation]),
        new Date("2026-07-19T13:30:00.000Z"),
      )?.applied.id,
    ).toBe("a");
  });

  it("uses the JST date when UTC is still the previous day", () => {
    // 2026-07-20 08:00 JST
    const reservation = rescheduleReservation(
      makeReservation({ id: "a", time: "07:00" }),
      new Date("2026-07-19T23:00:00.000Z"),
    );

    expect(reservation.lastAppliedDate).toBe("2026-07-20");
  });
});
