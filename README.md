<h1 align="center">dotlinks</h1>

<p align="center">Personal links page with a terminal UI. Runs neofetch-style intro, lists links from external URLs.</p>

<p align="center">
  <a href="https://github.com/kubisgg/dotlinks/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/kubisgg/dotlinks/ci.yml?branch=main&label=CI&style=flat-square&logo=githubactions&logoColor=white" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0-blue?style=flat-square&logo=gnu&logoColor=white" alt="License: AGPL-3.0"></a>
  <img src="https://img.shields.io/github/package-json/dependency-version/kubisgg/dotlinks/astro?logo=astro&style=flat-square" alt="Astro version">
  <img src="https://img.shields.io/github/package-json/dependency-version/kubisgg/dotlinks/react?logo=react&style=flat-square" alt="React version">
</p>

<p align="center">
  <a href="https://kubisgg.dev"><img src="https://img.shields.io/badge/live_demo-kubisgg.dev-c8412f?style=for-the-badge&labelColor=0d0d10&logo=gnometerminal&logoColor=c8412f" alt="Live demo: kubisgg.dev"></a>
</p>

<p align="center">
  <a href="https://kubisgg.dev">
    <img src="docs/screenshot.png" alt="dotlinks terminal page with neofetch info, last watched film and links" width="600">
  </a>
</p>

---

## Features

- Typewriter intro animation
- Keyboard navigation - `j`/`k` or `↑`/`↓` to select, `Enter` to open
- Links and bio fetched from external URLs at build time
- Latest film entry from Letterboxd RSS, fetched by a Vercel function and cached for 1 hour ([details](#letterboxd-film))

## Stack

- [Astro](https://astro.build) - static site generator with one on-demand route
- [React](https://react.dev) - interactive shell component
- [@astrojs/vercel](https://docs.astro.build/en/guides/integrations-guide/vercel/) - serverless function for `/api/letterboxd`
- [react-icons](https://react-icons.github.io/react-icons) - icons
- [Vitest](https://vitest.dev) - unit tests
- [Playwright](https://playwright.dev) - browser tests in Chromium, WebKit and Firefox

## Setup

```bash
pnpm install
```

Copy `.env.example` to `.env` and fill in URLs:

```env
LINKS_URL=https://example.com/links.json
BIO_URL=https://example.com/bio.txt
LETTERBOXD_USER=username
```

```bash
pnpm dev      # localhost:4321
pnpm test     # unit and browser tests (test:unit, test:e2e)
              # browser tests need: pnpm exec playwright install --with-deps chromium webkit firefox
pnpm lint     # ESLint
pnpm knip     # unused files, exports and dependencies
pnpm build
```

## Data format

**`LINKS_URL`** - JSON array:

```json
[
  { "id": "github", "label": "github", "handle": "user",           "href": "https://github.com/user",       "icon": "SiGithub" },
  { "id": "email",  "label": "email",  "handle": "hi@example.com", "href": "mailto:hi@example.com",         "icon": "MdEmail" }
]
```

`id` must be unique. `icon` is a [react-icons](https://react-icons.github.io/react-icons) component name, rendered at build time. `Fa`, `Hi` and `Io` names resolve to `fa6`, `hi2` and `io5`, so the older `fa`, `hi` and `io` packs are not supported. Links with a missing or unknown `icon` get `·` and a warning in the build log.

**`BIO_URL`** - plain text file

**`LETTERBOXD_USER`** - Letterboxd username, optional. Without it the film row is hidden. Astro reads it at build time, so after setting or changing it on Vercel, redeploy.

## Letterboxd film

The page itself is static: Astro prerenders `index.html` at build time, so links and bio only change on the next deploy. The film row has to stay current between deploys, so it comes from one on-demand route, `src/pages/api/letterboxd.js` (`prerender = false`). The Vercel adapter deploys that route as a serverless function. Everything else is served as static files.

Request flow:

1. An inline script in `<head>` calls `GET /api/letterboxd` before the shell hydrates. Builds without `LETTERBOXD_USER` leave it out. The shell holds the `neofetch` output until the film arrives, for up to 1.5 s. A film that arrives later isn't shown on that visit, so it can't push the page down.
2. The function fetches `https://letterboxd.com/<LETTERBOXD_USER>/rss/` and returns the first entry that has a `letterboxd:filmTitle`. The feed is ordered by when entries were published, so this is the latest logged film, not necessarily the latest watch date. The feed also contains lists, which have no film title and are skipped.
3. Vercel's CDN caches the response for 1 hour (`s-maxage=3600`). After that it serves the old response while it fetches a fresh one in the background (`stale-while-revalidate`). Cached requests don't run the function or hit Letterboxd.
4. If the refresh fails, Vercel keeps serving the last good film for up to 7 days (`stale-if-error=604800`). Vercel doesn't cache error responses, so the old film stays in place until a refresh succeeds.

Response:

```json
{
  "title": "Interstellar",
  "year": "2014",
  "rating": 5,
  "liked": true,
  "rewatch": true,
  "watched": "2026-10-25",
  "logged": "Mon, 26 Oct 2026 13:00:30 +1300",
  "url": "https://letterboxd.com/user/film/interstellar/"
}
```

`rating` is `null` for unrated films. `watched` is the date from the diary entry and has no time. For films watched today or yesterday, the shell shows hours since `logged`, the time the entry was added.

Failures:

| Case | Response | Page |
| --- | --- | --- |
| `LETTERBOXD_USER` not set | `404`, `null` | row hidden |
| RSS fetch fails or the feed has no films | `502`, `null` | last cached film, or row hidden if there is none |

The CDN cache is per region and best-effort. A rarely requested entry can be evicted, and after that a failed fetch hides the row until Letterboxd is back.

## License

[AGPL-3.0-only](LICENSE). You can use, modify and self-host this project, but if you run a modified version as a public website, you must publish its source code under the same license.
