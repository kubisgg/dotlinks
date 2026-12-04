import { describe, expect, it } from "vitest";
import { uptimeDays } from "../src/lib/uptime.js";

describe("uptimeDays", () => {
  it("counts whole days since 2005-01-01 in local time", () => {
    expect(uptimeDays(new Date(2005, 0, 1, 23, 59))).toBe(0);
    expect(uptimeDays(new Date(2006, 0, 1, 0, 1))).toBe(365);
    expect(uptimeDays(new Date(2026, 11, 4, 12))).toBe(8007);
  });

  // Summer days in Europe/Warsaw (see vitest.config.js) start an hour short of a whole number of days.
  it("doesn't lose a day during summer time", () => {
    expect(uptimeDays(new Date(2026, 6, 1))).toBe(7851);
  });
});
