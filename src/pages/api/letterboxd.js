export const prerender = false;

const USER = import.meta.env.LETTERBOXD_USER;

const tag = (item, name) => {
  const m = item.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`));
  return m ? m[1].trim() : null;
};

const decode = (s) =>
  s
    .replace(/&#0*39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

export function parseLatestFilm(xml) {
  const items = xml.match(/<item>[\s\S]*?<\/item>/g) ?? [];
  // The feed also contains lists, which have no filmTitle.
  const item = items.find((i) => tag(i, "letterboxd:filmTitle"));
  if (!item) return null;
  const rating = tag(item, "letterboxd:memberRating");
  return {
    title: decode(tag(item, "letterboxd:filmTitle")),
    year: tag(item, "letterboxd:filmYear"),
    rating: rating ? Number(rating) : null,
    liked: tag(item, "letterboxd:memberLike") === "Yes",
    rewatch: tag(item, "letterboxd:rewatch") === "Yes",
    watched: tag(item, "letterboxd:watchedDate"),
    logged: tag(item, "pubDate"),
    url: tag(item, "link"),
  };
}

const json = (body, status, cache) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": cache },
  });

// Vercel never caches 5xx responses. stale-if-error makes the CDN keep serving
// the last good film for a week while Letterboxd is down. A feed without films
// is treated as an error too, so a Cloudflare challenge page served with 200
// can't overwrite the cached film.
const CACHE = "public, s-maxage=3600, stale-while-revalidate=2592000, stale-if-error=604800";

export async function GET() {
  if (!USER) return json(null, 404, "no-store");
  try {
    const res = await fetch(`https://letterboxd.com/${USER}/rss/`, {
      // Fail before Vercel's own timeout so the CDN can fall back to the cached film.
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const film = parseLatestFilm(await res.text());
    if (!film) throw new Error("no film in feed");
    return json(film, 200, CACHE);
  } catch (e) {
    console.error("[letterboxd]", e instanceof Error ? e.message : e);
    return json(null, 502, "no-store");
  }
}
