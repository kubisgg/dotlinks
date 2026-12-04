import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { filmWithin, starParts, timeAgo } from "../src/lib/film.js";

describe("starParts", () => {
  it.each([
    [5, { full: 5, half: false, empty: 0 }],
    [3.5, { full: 3, half: true, empty: 1 }],
    [0.5, { full: 0, half: true, empty: 4 }],
  ])("splits %s into full, half and empty stars", (rating, parts) => {
    expect(starParts(rating)).toEqual(parts);
  });
});

describe("timeAgo", () => {
  // Built from local-time parts so the results don't depend on the machine's time zone.
  const now = new Date(2026, 11, 2, 15, 0);
  const hoursBefore = (h) => new Date(now - h * 3600000).toUTCString();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
  });
  afterEach(() => vi.useRealTimers());

  it("shows hours for a film watched today and logged recently", () => {
    expect(timeAgo("2026-12-02", hoursBefore(3))).toBe("3h ago");
    expect(timeAgo("2026-12-02", hoursBefore(1))).toBe("1h ago");
  });

  it("shows minutes within the first hour, at least 1m", () => {
    expect(timeAgo("2026-12-02", hoursBefore(0.2))).toBe("12m ago");
    expect(timeAgo("2026-12-02", hoursBefore(3599 / 3600))).toBe("59m ago");
    expect(timeAgo("2026-12-02", hoursBefore(10 / 3600))).toBe("1m ago");
  });

  it("shows days by calendar date, not 24h periods", () => {
    expect(timeAgo("2026-11-25", hoursBefore(200))).toBe("1w ago");
    expect(timeAgo("2026-11-26", hoursBefore(150))).toBe("6d ago");
  });

  it("never goes negative when the visitor's clock or time zone is behind", () => {
    expect(timeAgo("2026-12-02", hoursBefore(-2))).toBe("1m ago");
    expect(timeAgo("2026-12-03", hoursBefore(-30))).toBe("1m ago");
  });

  it("shows months for an old film even if it was logged just now", () => {
    expect(timeAgo("2026-10-25", hoursBefore(10 / 3600))).toBe("1mo ago");
    expect(timeAgo("2026-10-25", hoursBefore(1))).toBe("1mo ago");
  });

  it.each([
    ["2026-11-18", "2w ago"],
    ["2026-09-01", "3mo ago"],
    ["2025-06-01", "1y ago"],
  ])("formats %s as %s", (watched, expected) => {
    expect(timeAgo(watched, hoursBefore(24 * 400))).toBe(expected);
  });
});

describe("filmWithin", () => {
  const film = { title: "Interstellar" };
  const after = (ms, value) =>
    new Promise((resolve) => setTimeout(resolve, ms, value));

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("returns a film that arrives before the deadline", async () => {
    const result = filmWithin(after(1499, film), 1500);
    await vi.advanceTimersByTimeAsync(1499);
    await expect(result).resolves.toBe(film);
  });

  it("gives up at the deadline without waiting for a slow film", async () => {
    let value = "pending";
    filmWithin(after(5000, film), 1500).then((v) => (value = v));
    await vi.advanceTimersByTimeAsync(1499);
    expect(value).toBe("pending");
    await vi.advanceTimersByTimeAsync(1);
    expect(value).toBeNull();
  });

  it.each([
    ["no request", () => undefined],
    ["a failed request", () => Promise.reject(new Error("offline"))],
  ])("returns null right away for %s", async (_, request) => {
    let value = "pending";
    filmWithin(request(), 1500).then((v) => (value = v));
    await vi.advanceTimersByTimeAsync(0);
    expect(value).toBeNull();
  });
});
