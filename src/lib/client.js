// Order matters: Edge, Opera and Samsung Internet UAs also contain "Chrome",
// and Chrome's contains "Safari".
const BROWSERS = [
  [/Edg(A|iOS)?\//, "Edge"],
  [/OPR\/|Opera/, "Opera"],
  [/SamsungBrowser\//, "Samsung Internet"],
  [/Firefox\/|FxiOS/, "Firefox"],
  [/Chrome\/|CriOS/, "Chrome"],
  [/Safari\//, "Safari"],
];
const SYSTEMS = [
  [/iPad/, "iPadOS"],
  [/iPhone|iPod/, "iOS"],
  [/Android/, "Android"],
  [/Windows/, "Windows"],
  [/Mac OS X/, "macOS"],
  [/CrOS/, "ChromeOS"],
  [/Linux/, "Linux"],
];

// iPadOS Safari sends a macOS user agent; only the touch support gives it away.
export function detectClient(ua, maxTouchPoints = 0) {
  const find = (list) => list.find(([re]) => re.test(ua))?.[1];
  const browser = find(BROWSERS);
  let system = find(SYSTEMS);
  if (system === "macOS" && maxTouchPoints > 1) system = "iPadOS";
  if (!browser && !system) return null;
  return [browser && `from ${browser}`, system && `on ${system}`]
    .filter(Boolean)
    .join(" ");
}
