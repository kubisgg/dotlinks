import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

// These prefixes exist in two pack versions with different drawings under the
// same names, so they always resolve to the current one.
const NEWEST = { fa: "fa6", hi: "hi2", io: "io5" };

async function loadIcon(name) {
  const prefix = name.match(/^[A-Z][a-z]+/)?.[0].toLowerCase();
  if (!prefix) return null;
  try {
    const pack = await import(/* @vite-ignore */ `react-icons/${NEWEST[prefix] ?? prefix}`);
    return pack[name] ?? null;
  } catch {
    return null;
  }
}

// Rendered at build time so the page ships a few inline SVGs, not icon packs.
// Width and height are 1em, the wrapper's font size sets the real size.
export async function linkIconSvg(link) {
  const Icon = typeof link.icon === "string" && (await loadIcon(link.icon));
  if (!Icon) {
    console.warn(
      link.icon
        ? `[icons] "${link.id}": no react-icons icon named "${link.icon}"`
        : `[icons] "${link.id}": missing "icon" in the links JSON`,
    );
    return null;
  }
  return renderToStaticMarkup(createElement(Icon));
}
