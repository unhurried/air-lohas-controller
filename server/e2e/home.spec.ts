import { test, expect, type Page } from "@playwright/test";
import { ROOM_NAMES } from "../src/lib/rooms";
import { authenticate, countSaves, delayServerActions } from "./helpers";

const ROOMS = [...ROOM_NAMES];
const [FIRST_ROOM, SECOND_ROOM] = ROOM_NAMES;

const mainCard = (page: Page) => page.getByRole("region", { name: "家全体の温度" });
const baseTemperature = (page: Page) => page.getByTestId("base-temperature");
const modeButton = (page: Page, name: string) =>
  page.getByRole("group", { name: "動作モード" }).getByRole("button", { name });
const roomRow = (page: Page, room: string) =>
  page.getByRole("listitem", { name: room, exact: true });

/** The dev server keeps state in memory across tests, so put it back to the defaults. */
async function resetSettings(page: Page) {
  const saves = countSaves(page);
  let clicks = 0;
  const click = async (name: string) => {
    await page.getByRole("button", { name, exact: true }).click();
    clicks += 1;
  };

  if ((await modeButton(page, "セーブ").getAttribute("aria-pressed")) !== "true") {
    await click("セーブ");
  }

  const temperature = parseInt((await baseTemperature(page).textContent()) ?? "", 10);
  for (let i = temperature; i > 22; i--) await click("基準温度を下げる");
  for (let i = temperature; i < 22; i++) await click("基準温度を上げる");

  for (const room of ROOMS) {
    const row = (await roomRow(page, room).textContent()) ?? "";
    const [, sign, value] = row.match(/([+−±])(\d)$/) ?? [];
    for (let i = 0; i < Number(value); i++) {
      await click(`${room}を${sign === "+" ? "下げる" : "上げる"}`);
    }
  }

  await expect.poll(saves).toBe(clicks);
}

test.describe("Home page – settings", () => {
  test.beforeEach(async ({ page }) => {
    await authenticate(page, "/");
    await resetSettings(page);
  });

  test("displays the page title and navigation link", async ({ page }) => {
    await expect(page.locator("h1")).toHaveText("Air LOHAS");
    await expect(page.getByRole("link", { name: "予約設定" })).toBeVisible();
  });

  test("shows the current mode and base temperature", async ({ page }) => {
    await expect(modeButton(page, "セーブ")).toHaveAttribute("aria-pressed", "true");
    await expect(baseTemperature(page)).toHaveText("22℃");
  });

  for (const mode of ["停止", "セーブ", "暖房", "冷房"]) {
    test(`can switch mode to ${mode}`, async ({ page }) => {
      await modeButton(page, mode).click();

      for (const other of ["停止", "セーブ", "暖房", "冷房"]) {
        await expect(modeButton(page, other)).toHaveAttribute(
          "aria-pressed",
          String(other === mode),
        );
      }
    });
  }

  test("only the temperature card changes color with the mode", async ({ page }) => {
    const color = (selector: string) =>
      page.locator(selector).first().evaluate((el) => getComputedStyle(el).backgroundColor);
    const bodyBefore = await color("body");
    const cardBefore = await color("section[data-mode]");

    await modeButton(page, "冷房").click();

    await expect.poll(() => color("section[data-mode]")).not.toBe(cardBefore);
    expect(await color("body")).toBe(bodyBefore);
    await expect(mainCard(page)).toHaveAttribute("data-mode", "cool");
  });

  test("can increase and decrease base temperature", async ({ page }) => {
    await page.getByRole("button", { name: "基準温度を上げる" }).click();
    await expect(baseTemperature(page)).toHaveText("23℃");

    await page.getByRole("button", { name: "基準温度を下げる" }).click();
    await expect(baseTemperature(page)).toHaveText("22℃");
  });

  test("room temperatures follow the base temperature and the offset", async ({ page }) => {
    await expect(page.getByRole("listitem")).toHaveCount(ROOMS.length);

    await page.getByRole("button", { name: `${SECOND_ROOM}を下げる` }).click();
    await expect(roomRow(page, SECOND_ROOM)).toContainText("21℃");
    await expect(roomRow(page, SECOND_ROOM)).toContainText("−1");

    await page.getByRole("button", { name: "基準温度を上げる" }).click();
    await expect(roomRow(page, SECOND_ROOM)).toContainText("22℃");
    await expect(roomRow(page, FIRST_ROOM)).toContainText("23℃");
  });

  test("room offset stops at +2", async ({ page }) => {
    const up = page.getByRole("button", { name: `${FIRST_ROOM}を上げる` });
    await up.click();
    await up.click();

    await expect(roomRow(page, FIRST_ROOM)).toContainText("+2");
    await expect(up).toBeDisabled();
  });

  test("settings are saved without any extra action", async ({ page }) => {
    const saves = countSaves(page);
    await modeButton(page, "暖房").click();
    await page.getByRole("button", { name: `${SECOND_ROOM}を上げる` }).click();
    await expect.poll(saves).toBe(2);
    await page.reload();

    await expect(modeButton(page, "暖房")).toHaveAttribute("aria-pressed", "true");
    await expect(roomRow(page, SECOND_ROOM)).toContainText("+1");
  });

  test("keeps every tap when tapping faster than the saves complete", async ({ page }) => {
    await delayServerActions(page, 250);
    const saves = countSaves(page);
    const up = page.getByRole("button", { name: "基準温度を上げる" });
    const seen: number[] = [];

    for (let i = 0; i < 6; i++) {
      await up.click();
      await page.waitForTimeout(150);
      seen.push(parseInt((await baseTemperature(page).textContent()) ?? "", 10));
    }

    expect(seen).toEqual([23, 24, 25, 26, 27, 28]);
    await expect.poll(saves).toBe(6);
    await expect(baseTemperature(page)).toHaveText("28℃");
    await page.reload();
    await expect(baseTemperature(page)).toHaveText("28℃");
  });

  for (const viewport of [
    { width: 360, height: 560 },
    { width: 412, height: 745 },
    { width: 1280, height: 720 },
  ]) {
    test(`fits in ${viewport.width}x${viewport.height} without scrolling`, async ({ page }) => {
      await page.setViewportSize(viewport);
      const overflow = await page.evaluate(() => ({
        x: document.documentElement.scrollWidth - innerWidth,
        y: document.documentElement.scrollHeight - innerHeight,
      }));
      expect(overflow).toEqual({ x: 0, y: 0 });
    });
  }

  test("shows the temperature and the rooms side by side on a wide screen", async ({ page }) => {
    const card = await mainCard(page).boundingBox();
    const rooms = await page.getByRole("list", { name: "部屋ごとの温度" }).boundingBox();
    expect(rooms!.x).toBeGreaterThan(card!.x + card!.width);
  });

  test("navigates to reservations page", async ({ page }) => {
    await page.getByRole("link", { name: "予約設定" }).click();
    await expect(page).toHaveURL(/\/reservations/);
    await expect(page.locator("h1")).toHaveText("予約設定");
  });
});
