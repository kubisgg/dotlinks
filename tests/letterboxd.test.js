import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseLatestFilm } from "../src/pages/api/letterboxd.js";

const feed = readFileSync(new URL("./fixtures/letterboxd-rss.xml", import.meta.url), "utf8");

const item = (fields) =>
  `<item>${Object.entries(fields)
    .map(([k, v]) => `<${k}>${v}</${k}>`)
    .join("")}</item>`;

describe("parseLatestFilm", () => {
  it("skips lists and returns the first film, even when it is unrated", () => {
    expect(parseLatestFilm(feed)).toEqual({
      title: "Day of the Wacko",
      year: "2002",
      rating: null,
      liked: true,
      rewatch: false,
      watched: "2026-11-27",
      logged: "Fri, 28 Nov 2026 09:15:00 +1300",
      url: "https://letterboxd.com/user/film/day-of-the-wacko/",
    });
  });

  it("reads unusual titles from the feed unchanged", () => {
    const titles = feed
      .match(/<item>[\s\S]*?<\/item>/g)
      .map(parseLatestFilm)
      .filter(Boolean)
      .map((film) => film.title);

    expect(titles).toEqual([
      "Day of the Wacko",
      "Interstellar",
      "Fight Club",
      "The Wolf of Wall Street",
      "Five Nights at Freddy's",
      "[REC]²",
      "WALL·E",
      "Monsters, Inc.",
    ]);
  });

  it("decodes HTML entities in titles", () => {
    const xml = item({ "letterboxd:filmTitle": "A Bug&#039;s Life &amp; Co" });
    expect(parseLatestFilm(xml).title).toBe("A Bug's Life & Co");
  });

  it("reads half-star ratings and rewatches", () => {
    const xml = item({
      "letterboxd:filmTitle": "Scream",
      "letterboxd:memberRating": "3.5",
      "letterboxd:rewatch": "Yes",
    });
    expect(parseLatestFilm(xml)).toMatchObject({ rating: 3.5, rewatch: true });
  });

  it("returns null when the feed has no films", () => {
    expect(parseLatestFilm(item({ title: "2025 tier list" }))).toBeNull();
  });
});

describe("GET /api/letterboxd", () => {
  const load = async (user) => {
    vi.stubEnv("LETTERBOXD_USER", user);
    vi.resetModules();
    return (await import("../src/pages/api/letterboxd.js")).GET;
  };

  beforeEach(() => vi.spyOn(console, "error").mockImplementation(() => {}));
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("returns the film with headers that keep it during Letterboxd outages", async () => {
    const fetch = vi.fn(async () => new Response(feed));
    vi.stubGlobal("fetch", fetch);
    const res = await (await load("user"))();

    expect(fetch).toHaveBeenCalledWith("https://letterboxd.com/user/rss/", {
      signal: expect.any(AbortSignal),
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toContain("stale-if-error=");
    expect((await res.json()).title).toBe("Day of the Wacko");
  });

  it("returns an uncached 502 when Letterboxd errors", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 503 })));
    const res = await (await load("user"))();

    expect(res.status).toBe(502);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("returns 502 for a 200 page without films, so it can't replace the cached film", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<html>Just a moment...</html>")));
    const res = await (await load("user"))();

    expect(res.status).toBe(502);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("returns 404 without fetching when LETTERBOXD_USER is not set", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const res = await (await load(""))();

    expect(res.status).toBe(404);
    expect(fetch).not.toHaveBeenCalled();
  });
});
