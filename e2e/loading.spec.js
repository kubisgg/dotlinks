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

// Opens the page with the browser clock paused and /api/letterboxd on hold,
// so each test decides whether the film arrives before or after the 1.5 s
// deadline, regardless of how fast the runner is. Resolves once the shell has
// hydrated (the client detection effect has filled in "Last login").
async function openPaused(page) {
  let release;
  const released = new Promise((resolve) => (release = resolve));
  await page.route("**/api/letterboxd", async (route) => {
    await released;
    await route.fulfill({ json: FILM });
  });
  const start = new Date("2026-12-04T12:00:00Z");
  await page.clock.install({ time: start });
  await page.clock.pauseAt(new Date(start.getTime() + 1000));
  await page.goto("/");
  await page.evaluate(recordNeofetch);
  await expect(page.locator(".last-login")).toContainText("from ");
  return async () => {
    release();
    await page.evaluate(() => window.filmRequest);
  };
}

// React renders on a real task between timer callbacks, and each step of the
// intro starts its next timer from an effect, so time has to move in small
// steps for those effects to run.
async function advance(page, ms) {
  for (let t = 0; t < ms; t += 20) await page.clock.runFor(20);
}

test("requests the film before the shell hydrates", async ({ page }) => {
  let hydrate;
  const hydrated = new Promise((resolve) => (hydrate = resolve));
  let shellHeld;
  const shellRequested = new Promise((resolve) => (shellHeld = resolve));
  await page.route("**/src/components/Shell.jsx*", async (route) => {
    shellHeld();
    await hydrated;
    await route.continue();
  });
  await page.route("**/api/letterboxd", (route) => route.fulfill({ json: FILM }));
  const filmRequested = page.waitForRequest("**/api/letterboxd", { timeout: 5000 });
  await page.goto("/", { waitUntil: "commit" });
  // Without this, a renamed module would slip past the route and the film
  // could be requested after hydration without failing the test.
  await shellRequested;
  await filmRequested;
  hydrate();
});

test("shows a film that arrives in time together with the neofetch output", async ({ page }) => {
  const deliverFilm = await openPaused(page);
  // Typing "neofetch" takes about 300 ms; the deadline is at 1.5 s.
  await advance(page, 600);
  await expect(page.locator("body")).toContainText("~/kubis neofetch");
  await expect(page.locator(".neofetch")).toHaveCount(0);

  await deliverFilm();
  // 1.3 s in total, so the film must show up without waiting for the deadline.
  await advance(page, 700);

  await expect(page.getByText("Last seen")).toBeVisible();
  const { heights, texts } = await recorded(page);
  expect(heights).toHaveLength(1);
  expect(texts.every((t) => t.includes("Interstellar"))).toBe(true);
});

test("prints neofetch without a film that misses the deadline", async ({ page }) => {
  const deliverFilm = await openPaused(page);
  await advance(page, 2000);
  await expect(page.locator(".neofetch")).toBeVisible();

  await deliverFilm();
  await advance(page, 2000);

  await expect(page.getByText("Last seen")).toHaveCount(0);
  expect((await recorded(page)).heights).toHaveLength(1);
});

test("drops a film that arrives after the intro was skipped", async ({ page }) => {
  const deliverFilm = await openPaused(page);
  await page.locator(".last-login").click();
  // The clock hasn't moved, so only the skip can have finished the intro.
  await expect(page.getByText("ls links/")).toBeVisible();

  await deliverFilm();
  await advance(page, 2000);

  await expect(page.getByText("Last seen")).toHaveCount(0);
  expect((await recorded(page)).heights).toHaveLength(1);
});

test("renders uptime as a number from the first frame", async ({ page }) => {
  const deliverFilm = await openPaused(page);
  await deliverFilm();
  await advance(page, 1000);
  await expect(page.locator(".neofetch")).toBeVisible();

  const { texts } = await recorded(page);
  expect(texts.length).toBeGreaterThan(0);
  for (const text of texts) expect(text).toMatch(/Uptime\s*\d+ days/);
});

test("loads JetBrains Mono from the site instead of Google Fonts", async ({ page }) => {
  const fonts = [];
  const google = [];
  page.on("request", (r) => {
    if (/google|gstatic/.test(r.url())) google.push(r.url());
  });
  page.on("requestfinished", async (r) => {
    const { pathname } = new URL(r.url());
    if (pathname.startsWith("/fonts/")) fonts.push([pathname, (await r.response())?.status()]);
  });
  await page.route("**/api/letterboxd", (route) => route.fulfill({ json: FILM }));
  await page.goto("/");
  await expect(page.locator(".neofetch")).toBeVisible();

  expect(google).toEqual([]);
  expect(fonts).toEqual(
    expect.arrayContaining([
      ["/fonts/jetbrains-mono-latin.woff2", expect.any(Number)],
      ["/fonts/jetbrains-mono-symbols.woff2", expect.any(Number)],
    ]),
  );
  expect(fonts.every(([, status]) => status < 400)).toBe(true);
  const loaded = await page.evaluate(
    () => [...document.fonts].filter((f) => f.family.includes("JetBrains Mono") && f.status === "loaded").length,
  );
  expect(loaded).toBeGreaterThanOrEqual(2);
});
