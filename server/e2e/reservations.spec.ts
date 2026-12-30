import { test, expect, type Page } from "@playwright/test";
import { authenticate, countSaves, delayServerActions } from "./helpers";
import { ROOM_NAMES } from "../src/lib/rooms";

const [, SECOND_ROOM] = ROOM_NAMES;

const items = (page: Page) => page.getByTestId("reservation");
const addButton = (page: Page) => page.getByRole("button", { name: "予約を追加" });
const deleteButton = (page: Page) => page.getByRole("button", { name: "この予約を削除" });
const header = (page: Page, time: string) =>
  page.locator("button[aria-expanded]").filter({ hasText: time });

/** Add a reservation, which opens for editing, and set its time. */
async function addReservation(page: Page, time: string) {
  await addButton(page).click();
  await page.getByLabel("予約時刻").fill(time);
  await expect(header(page, time)).toBeVisible();
}

test.describe("Reservations page", () => {
  test.beforeEach(async ({ page }) => {
    await authenticate(page, "/reservations");

    // Clean up any existing reservations to ensure a clean slate
    const saves = countSaves(page);
    const initialCount = await items(page).count();
    for (let count = initialCount; count > 0; count--) {
      if ((await deleteButton(page).count()) === 0) {
        await page.locator("button[aria-expanded]").first().click();
      }
      await deleteButton(page).click();
      await expect(items(page)).toHaveCount(count - 1);
    }
    await expect.poll(saves).toBe(initialCount);
  });

  test("displays the page title, back link and empty state", async ({ page }) => {
    await expect(page.locator("h1")).toHaveText("予約設定");
    await expect(page.getByRole("link", { name: "戻る" })).toBeVisible();
    await expect(page.getByText("予約はありません")).toBeVisible();
  });

  test("opens a new reservation for editing", async ({ page }) => {
    await addButton(page).click();

    await expect(items(page)).toHaveCount(1);
    await expect(header(page, "07:00")).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByLabel("予約時刻")).toHaveValue("07:00");
    await expect(page.getByRole("switch")).toHaveAttribute("aria-checked", "true");
    await expect(page.getByRole("listitem")).toHaveCount(8);
  });

  test("keeps edits made before the new reservation is saved", async ({ page }) => {
    await delayServerActions(page, 400);
    const saves = countSaves(page);
    await addButton(page).click();
    await page.getByLabel("予約時刻").fill("08:30");
    await page.getByRole("button", { name: "停止" }).click();
    await page.getByRole("button", { name: `${SECOND_ROOM}を上げる` }).click();
    await expect.poll(saves).toBe(4);

    await expect(header(page, "08:30")).toHaveAttribute("aria-expanded", "true");
    await page.reload();

    await expect(items(page)).toHaveCount(1);
    await expect(header(page, "08:30")).toContainText("停止");
    await header(page, "08:30").click();
    await expect(page.getByRole("listitem", { name: SECOND_ROOM })).toContainText("+1");
  });

  test("can turn a reservation off", async ({ page }) => {
    const saves = countSaves(page);
    await addReservation(page, "09:00");
    const toggle = page.getByRole("switch", { name: "09:00の予約を有効にする" });

    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-checked", "false");
    await expect.poll(saves).toBe(3);
    await page.reload();
    await expect(toggle).toHaveAttribute("aria-checked", "false");
  });

  test("can delete a reservation", async ({ page }) => {
    const saves = countSaves(page);
    await addReservation(page, "10:00");
    await deleteButton(page).click();

    await expect(page.getByText("予約はありません")).toBeVisible();
    await expect.poll(saves).toBe(3);
    await page.reload();
    await expect(page.getByText("予約はありません")).toBeVisible();
  });

  test("sorts reservations by time and opens one at a time", async ({ page }) => {
    await addReservation(page, "22:00");
    await addReservation(page, "06:00");

    const headers = page.locator("button[aria-expanded]");
    await expect(headers.nth(0)).toContainText("06:00");
    await expect(headers.nth(1)).toContainText("22:00");
    await expect(page.getByLabel("予約時刻")).toHaveCount(1);
  });

  test.describe("on a device that uses 12-hour time", () => {
    test.use({ locale: "en-US" });

    test("shows the time in 24-hour format and opens the native picker", async ({ page }) => {
      await addReservation(page, "22:05");
      const input = page.getByLabel("予約時刻");
      const field = input.locator("..");

      await expect(field).toHaveText("22:05");
      await expect(input).toHaveCSS("opacity", "0");
      const screenArea = await field.boundingBox();
      expect(await input.boundingBox()).toEqual(screenArea);

      await input.evaluate((el: HTMLInputElement) => {
        el.showPicker = () => {
          el.dataset.pickerOpened = "true";
        };
      });
      await input.click();
      await expect(input).toHaveAttribute("data-picker-opened", "true");
    });

    test("keeps the time when the native picker clears it", async ({ page }) => {
      await addReservation(page, "22:05");
      await page.getByLabel("予約時刻").fill("");

      await expect(page.getByLabel("予約時刻")).toHaveValue("22:05");
      await expect(header(page, "22:05")).toBeVisible();
    });
  });

  test("can edit the mode and base temperature", async ({ page }) => {
    await addReservation(page, "15:00");
    await page
      .getByRole("group", { name: "動作モード" })
      .getByRole("button", { name: "暖房" })
      .click();

    const temperature = page.getByTestId("reservation-base-temperature");
    const before = parseInt((await temperature.textContent()) ?? "", 10);
    await page.getByRole("button", { name: "基準温度を上げる" }).click();

    await expect(temperature).toHaveText(`${before + 1}℃`);
    await expect(header(page, "15:00")).toContainText(`暖房 ${before + 1}℃`);
  });

  test("does not use mode colors", async ({ page }) => {
    await addReservation(page, "16:00");
    const selectedColor = () =>
      page
        .locator('[role="group"] [aria-pressed="true"]')
        .evaluate((el) => getComputedStyle(el).backgroundColor);
    const group = page.getByRole("group", { name: "動作モード" });

    await group.getByRole("button", { name: "暖房" }).click();
    const heat = await selectedColor();
    await group.getByRole("button", { name: "冷房" }).click();

    expect(await selectedColor()).toBe(heat);
    await expect(page.locator("[data-mode]")).toHaveCount(0);
  });

  test("can collapse an expanded reservation by clicking it again", async ({ page }) => {
    await addReservation(page, "17:00");
    await header(page, "17:00").click();
    await expect(page.getByLabel("予約時刻")).toHaveCount(0);

    await header(page, "17:00").click();
    await expect(page.getByLabel("予約時刻")).toBeVisible();
  });

  test("navigates back to home page", async ({ page }) => {
    await page.getByRole("link", { name: "戻る" }).click();
    await expect(page).toHaveURL(/\/\?key=|\/$/);
    await expect(page.locator("h1")).toHaveText("Air LOHAS");
  });
});
