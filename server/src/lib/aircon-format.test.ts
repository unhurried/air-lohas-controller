import { describe, expect, it } from "vitest";
import { formatRoomOffset, formatSettingsSummary } from "./aircon-format";
import { DEFAULT_SETTINGS } from "./aircon-normalize";

describe("formatRoomOffset", () => {
  it.each([
    [2, "+2"],
    [0, "±0"],
    [-2, "−2"],
  ])("formats %i as %s", (offset, expected) => {
    expect(formatRoomOffset(offset)).toBe(expected);
  });
});

describe("formatSettingsSummary", () => {
  it("shows the mode and base temperature", () => {
    expect(
      formatSettingsSummary({ ...DEFAULT_SETTINGS, mode: "heat", baseTemperature: 23 }),
    ).toBe("暖房 23℃");
  });

  it("omits the temperature when stopped", () => {
    expect(formatSettingsSummary({ ...DEFAULT_SETTINGS, mode: "-" })).toBe("停止");
  });
});
