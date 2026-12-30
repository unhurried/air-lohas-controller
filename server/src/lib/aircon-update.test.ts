import { describe, expect, it } from "vitest";
import type { AirconSettings, CurrentAirconSettings } from "./aircon-types";
import { DEFAULT_CURRENT_SETTINGS, DEFAULT_SETTINGS } from "./aircon-normalize";
import { nextUpdatedAt, updateCurrentSettings } from "./aircon-update";

const PREVIOUS = "2026-01-01T00:00:00.500Z";
const NOW = new Date("2026-01-01T00:01:00.000Z");

const current: CurrentAirconSettings = {
  ...DEFAULT_SETTINGS,
  mode: "heat",
  updatedAt: PREVIOUS,
};
const next: AirconSettings = {
  ...DEFAULT_SETTINGS,
  mode: "cool",
  baseTemperature: 26,
};

describe("nextUpdatedAt", () => {
  it("uses the current time when it is later than the previous value", () => {
    expect(nextUpdatedAt(PREVIOUS, NOW)).toBe("2026-01-01T00:01:00.000Z");
  });

  it("advances by 1ms when saved twice within the same millisecond", () => {
    expect(nextUpdatedAt(PREVIOUS, new Date(PREVIOUS))).toBe(
      "2026-01-01T00:00:00.501Z",
    );
  });

  it("never goes backwards when the clock is behind the previous value", () => {
    expect(nextUpdatedAt(PREVIOUS, new Date("2025-12-31T00:00:00.000Z"))).toBe(
      "2026-01-01T00:00:00.501Z",
    );
  });
});

describe("updateCurrentSettings", () => {
  it("saves unconditionally when no expected updatedAt is given", () => {
    expect(updateCurrentSettings(current, next, NOW)).toEqual({
      saved: true,
      currentSettings: { ...next, updatedAt: "2026-01-01T00:01:00.000Z" },
    });
  });

  it("saves when the expected updatedAt matches", () => {
    const result = updateCurrentSettings(current, next, NOW, PREVIOUS);
    expect(result.saved).toBe(true);
    expect(result.currentSettings.mode).toBe("cool");
  });

  it("keeps the current settings when the expected updatedAt is stale", () => {
    expect(
      updateCurrentSettings(current, next, NOW, "2025-12-31T23:59:00.000Z"),
    ).toEqual({ saved: false, currentSettings: current });
  });

  it("accepts the initial updatedAt for a state that was never saved", () => {
    const result = updateCurrentSettings(
      DEFAULT_CURRENT_SETTINGS,
      next,
      NOW,
      DEFAULT_CURRENT_SETTINGS.updatedAt,
    );
    expect(result.saved).toBe(true);
  });
});
