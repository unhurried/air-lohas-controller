import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "./aircon-normalize";
import { ROOM_NAMES } from "./rooms";

describe("room names", () => {
  it("give every room a default offset of 0, in order", () => {
    expect(Object.keys(DEFAULT_SETTINGS.roomOffsets)).toEqual([...ROOM_NAMES]);
    expect(Object.values(DEFAULT_SETTINGS.roomOffsets)).toEqual(ROOM_NAMES.map(() => 0));
  });
});
