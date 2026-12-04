// A stand-in start date so the page doesn't reveal the real birthday.
const BOOT = Date.UTC(2005, 0, 1);

// Uses the visitor's calendar date, with UTC math so DST shifts don't drop a day.
export function uptimeDays(now = new Date()) {
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((today - BOOT) / 86400000);
}
