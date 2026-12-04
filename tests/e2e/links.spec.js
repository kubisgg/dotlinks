import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { FILM } from "../fixtures/film.js";

const LINKS = JSON.parse(readFileSync(new URL("../fixtures/links.json", import.meta.url)));

// Records window.open calls instead of opening tabs, and link clicks, which is
// how Enter on a focused link opens it natively. Every request that leaves the
// dev server gets an empty answer, so a link that does open stays offline.
async function open(page) {
  await page.context().route(/^https?:\/\/(?!localhost)/, (route) => route.fulfill({ body: "" }));
  await page.addInitScript(() => {
    window.opened = [];
    window.open = (...args) => {
      window.opened.push(args[0]);
      return null;
    };
    window.clicked = [];
    addEventListener("click", (e) => window.clicked.push(e.target.closest("a")?.href), true);
  });
  await page.route("**/api/letterboxd", (route) => route.fulfill({ json: FILM }));
  await page.goto("/");
  // The key handler is attached once the intro has finished.
  await expect(page.locator("body")).toContainText(`~/kubis open ${LINKS[0].label}`);
}

// Start of MdEmail's path data, so a wrong icon fails the match.
const MD_EMAIL_PATH = "M20 4H4c-1.1 0-1.99.9-1.99 2L2 18";

const rows = (page) => page.locator("[data-directory-link]");
const opened = (page) => page.evaluate(() => window.opened);
const clicked = (page) => page.evaluate(() => window.clicked);

async function expectSelected(page, index) {
  await expect(page.locator("body")).toContainText(`~/kubis open ${LINKS[index].label}`);
  await expect(rows(page).nth(index)).toContainText("▶");
  await expect(rows(page).filter({ hasText: "▶" })).toHaveCount(1);
}

test("moves the selection with j/k and the arrow keys and wraps around", async ({ page }) => {
  await open(page);
  await expectSelected(page, 0);

  await page.keyboard.press("k");
  await expectSelected(page, 2);
  await page.keyboard.press("j");
  await expectSelected(page, 0);
  await page.keyboard.press("ArrowDown");
  await expectSelected(page, 1);
  await page.keyboard.press("ArrowUp");
  await expectSelected(page, 0);
  await page.keyboard.press("ArrowUp");
  await expectSelected(page, 2);
  await page.keyboard.press("ArrowDown");
  await expectSelected(page, 0);
});

test("selects the row under the mouse or focus", async ({ page }) => {
  await open(page);
  await rows(page).nth(2).hover();
  await expectSelected(page, 2);
  await rows(page).nth(1).focus();
  await expectSelected(page, 1);
});

test("Enter opens the selected link, not the focused row", async ({ page }) => {
  await open(page);
  await rows(page).nth(0).focus();
  await page.keyboard.press("j");
  await page.keyboard.press("j");
  await expectSelected(page, 2);
  await expect(rows(page).nth(0)).toBeFocused();

  await page.keyboard.press("Enter");
  expect(await opened(page)).toEqual([LINKS[2].href]);
  expect(await clicked(page)).toEqual([]);
});

test("Enter on the film link opens the film, not the selected link", async ({ page }) => {
  await open(page);
  const tab = page.context().waitForEvent("page");
  await page.getByRole("link", { name: FILM.title }).focus();
  await page.keyboard.press("Enter");

  const film = await tab;
  await film.waitForURL(FILM.url);
  expect(await opened(page)).toEqual([]);
});

test("shows the icon from the links JSON and a dot for an unknown icon", async ({ page }) => {
  await open(page);
  // The selected row shows ▶ in place of its icon.
  await expect(rows(page).nth(1).locator(`path[d^="${MD_EMAIL_PATH}"]`)).toHaveCount(1);
  await expect(rows(page).nth(2).locator("svg")).toHaveCount(0);
  await expect(rows(page).nth(2)).toHaveText(new RegExp(`^·${LINKS[2].label}`));
});

test("fits a phone screen without horizontal scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await open(page);

  await expect(page.locator(".last-login-sep")).toHaveCSS("display", "none");
  // The terminal window hides its overflow, so clipped text wouldn't make the
  // page scroll.
  const overflowing = await page.evaluate(() =>
    [document.documentElement, document.body, ...document.querySelectorAll("body *")]
      .filter((el) => el.matches("html, body") || getComputedStyle(el).overflowX !== "visible")
      .filter((el) => el.scrollWidth > el.clientWidth)
      .map((el) => el.outerHTML.slice(0, 80)),
  );
  expect(overflowing).toEqual([]);
});
