import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { GET as activity } from "./api/activity.js";
import { GET as badge } from "./api/badge.js";
import { GET as card } from "./api/card.js";

const PORT = Number(process.env.PORT) || 7998;
const HOST = "127.0.0.1";

const routes = new Map([
  ["/api/activity", activity],
  ["/api/badge", badge],
  ["/api/card", card],
]);

const pages = new Map<string, [file: string, type: string]>([
  ["/", ["index.html", "text/html"]],
  ["/editor", ["editor.html", "text/html"]],
  ["/style.css", ["style.css", "text/css"]],
  ["/editor.js", ["editor.js", "text/javascript"]],
  ["/landing.js", ["landing.js", "text/javascript"]],
  ["/footer.js", ["footer.js", "text/javascript"]],
  ["/logo.svg", ["logo.svg", "image/svg+xml"]],
  ["/activity-demo.svg", ["activity-demo.svg", "image/svg+xml"]],
]);

createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://${HOST}:${PORT}`);
  const route = routes.get(url.pathname);
  if (route) {
    const response = await route(new Request(url));
    res.writeHead(response.status, Object.fromEntries(response.headers)).end(await response.text());
  } else if (pages.has(url.pathname)) {
    const [file, type] = pages.get(url.pathname)!;
    const page = await readFile(new URL(`./public/${file}`, import.meta.url));
    res.writeHead(200, { "Content-Type": `${type}; charset=utf-8` }).end(page);
  } else {
    res.writeHead(404).end("Not found");
  }
}).listen(PORT, HOST, () => console.log(`Listening on http://${HOST}:${PORT}`));
