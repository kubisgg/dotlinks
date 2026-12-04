// Serves links.json as LINKS_URL for the browser tests. Astro fetches it on the
// server, so page.route can't mock it.
import { readFileSync } from "node:fs";
import { createServer } from "node:http";

const links = readFileSync(new URL("links.json", import.meta.url));

createServer((_, res) => {
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(links);
}).listen(Number(process.argv[2]));
