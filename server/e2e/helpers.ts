import { type Page } from "@playwright/test";

/** The access secret used in playwright.config.ts webServer env. */
export const ACCESS_SECRET = "e2e-test-secret";

/**
 * Authenticate by navigating with the `?key=` query parameter.
 * The middleware sets a cookie, so subsequent navigation won't need the param.
 */
export async function authenticate(page: Page, path = "/") {
  await page.goto(`${path}?key=${ACCESS_SECRET}`);
}

/**
 * Delay every Server Action so that taps overlap with in-flight saves,
 * as they do on a real network.
 */
export async function delayServerActions(page: Page, delayMs: number) {
  await page.route("**/*", async (route) => {
    if (route.request().method() === "POST") {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
    await route.continue();
  });
}

/**
 * Count completed saves (Server Action responses). Reloading before a save completes
 * drops it, so poll this before reloading.
 */
export function countSaves(page: Page): () => number {
  let count = 0;
  page.on("requestfinished", (request) => {
    if (request.method() === "POST") {
      count += 1;
    }
  });
  return () => count;
}
