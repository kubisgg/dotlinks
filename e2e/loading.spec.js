import { expect, test } from "@playwright/test";

const FILM = {
  title: "Interstellar",
  year: "2014",
  rating: 4.5,
  liked: true,
  rewatch: false,
  watched: "2026-10-25",
  logged: "Mon, 26 Oct 2026 13:00:30 +1300",
  url: "https://letterboxd.com/user/film/interstellar/",
};

// Records every DOM change and resize of the neofetch output from the moment
// it mounts, so a state that only lasts one frame (a late row, a placeholder
// value, a font swap) still shows up.
function recordNeofetch() {
  const recorded = (window.recorded = { heights: [], texts: new Set() });
  let watched = null;
  const addHeight = (el) => {
    if (recorded.heights.at(-1) !== el.offsetHeight) recorded.heights.push(el.offsetHeight);
  };
  // Catches a font swap, which resizes without a DOM change.
  const resize = new ResizeObserver(([entry]) => addHeight(entry.target));
  const check = () => {
    const neofetch = document.querySelector(".neofetch");
    if (!neofetch) return;
    if (neofetch !== watched) {
      watched = neofetch;
      resize.observe(neofetch);
    }
    // ResizeObserver only runs with rendering, which headless WebKit skips on
    // the first page of a run, so DOM changes measure the height too.
    addHeight(neofetch);
    recorded.texts.add(neofetch.textContent);
  };
  new MutationObserver(check).observe(document, {
    subtree: true,
    childList: true,
    characterData: true,
  });
}

const recorded = (page) =>
  page.evaluate(() => ({
    heights: window.recorded.heights,
    texts: [...window.recorded.texts],
  }));

// Opens the page with /api/letterboxd on hold until the test calls release().
// While the film is held, neofetch can't print, so a recorder installed after
// load still sees its first render.
async function openWithFilmHeld(page) {
  let release;
  const released = new Promise((resolve) => (release = resolve));
  await page.route("**/api/letterboxd", async (route) => {
    await released;
    await route.fulfill({ json: FILM });
  });
  await page.goto("/");
  await page.evaluate(recordNeofetch);
  return release;
}

// The intro types "neofetch" right after hydration, then waits for the film.
const typedNeofetch = (page) =>
  expect(page.locator("body")).toContainText("~/kubis neofetch");

test("shows a film that arrives in time together with the neofetch output", async ({ page }) => {
  const release = await openWithFilmHeld(page);
  await typedNeofetch(page);
  await page.waitForTimeout(300);
  await expect(page.locator(".neofetch")).toHaveCount(0);

  release();
  await expect(page.getByText("Last seen")).toBeVisible();
  await page.waitForTimeout(1000);

  const { heights, texts } = await recorded(page);
  expect(heights).toHaveLength(1);
  expect(texts.every((t) => t.includes("Interstellar"))).toBe(true);
});

test("drops a film that misses the deadline instead of inserting it later", async ({ page }) => {
  const release = await openWithFilmHeld(page);
  await expect(page.locator(".neofetch")).toBeVisible({ timeout: 5000 });

  release();
  await page.waitForTimeout(1500);

  await expect(page.getByText("Last seen")).toHaveCount(0);
  expect((await recorded(page)).heights).toHaveLength(1);
});

test("drops a film that arrives after the intro was skipped", async ({ page }) => {
  const release = await openWithFilmHeld(page);
  await typedNeofetch(page);
  await page.locator(".last-login").click();
  await expect(page.getByText("ls links/")).toBeVisible();

  release();
  await page.waitForTimeout(1500);

  await expect(page.getByText("Last seen")).toHaveCount(0);
  expect((await recorded(page)).heights).toHaveLength(1);
});

test("renders uptime as a number from the first frame", async ({ page }) => {
  const release = await openWithFilmHeld(page);
  release();
  await expect(page.locator(".neofetch")).toBeVisible();
  await page.waitForTimeout(500);

  const { texts } = await recorded(page);
  expect(texts.length).toBeGreaterThan(0);
  for (const text of texts) expect(text).toMatch(/Uptime\s*\d+ days/);
});

test("loads JetBrains Mono from the site instead of Google Fonts", async ({ page }) => {
  const external = [];
  page.on("request", (r) => {
    if (!r.url().startsWith(new URL(page.url() || "http://localhost").origin)) external.push(r.url());
  });
  await page.route("**/api/letterboxd", (route) => route.fulfill({ json: FILM }));
  await page.goto("/");
  await expect(page.locator(".neofetch")).toBeVisible();

  expect(external.filter((u) => /google|gstatic/.test(u))).toEqual([]);
  expect(await page.evaluate(() => document.fonts.check('13.5px "JetBrains Mono"', "a█"))).toBe(true);
});
