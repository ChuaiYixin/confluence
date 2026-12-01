// Serves ./out like the static host does (files first, then the rewrites in vercel.json).  npm run serve:static
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve("out");
const PORT = Number(process.env.PORT ?? 3300);
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".txt": "text/plain", ".json": "application/json", ".wasm": "application/wasm", ".db": "application/octet-stream", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".woff2": "font/woff2", ".webp": "image/webp" };
const REWRITES = [
  [/^\/pay\/(?!_\/)[^/]+\/(.*)$/, "/pay/_/$1"],
  [/^\/merchant\/orders\/(?!_\/)[^/]+\/(.*)$/, "/merchant/orders/_/$1"],
];

function fileFor(p) {
  const f = path.join(ROOT, decodeURIComponent(p));
  if (!f.startsWith(ROOT)) return null;
  if (fs.existsSync(f) && fs.statSync(f).isFile()) return f;
  if (fs.existsSync(path.join(f, "index.html"))) return path.join(f, "index.html");
  return null;
}

http
  .createServer((req, res) => {
    let p = new URL(req.url, "http://x").pathname;
    if (!path.extname(p) && !p.endsWith("/")) {
      res.writeHead(308, { location: p + "/" });
      return res.end();
    }
    let f = fileFor(p);
    if (!f) for (const [re, to] of REWRITES) if (re.test(p)) { f = fileFor(p.replace(re, to)); break; }
    if (!f) {
      res.writeHead(404, { "content-type": TYPES[".html"] });
      return res.end(fs.readFileSync(path.join(ROOT, "404.html")));
    }
    res.writeHead(200, { "content-type": TYPES[path.extname(f)] ?? "application/octet-stream" });
    fs.createReadStream(f).pipe(res);
  })
  .listen(PORT, () => console.log(`Static site on http://localhost:${PORT}`));
