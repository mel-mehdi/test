// server.js — Node 18+ (uses built-in fetch)
// Local static server + CORS proxy for https://campus-api.um6p.ma
const http = require("http");
const fs   = require("fs");
const path = require("path");

const TARGET = "https://campus-api.um6p.ma";
const PORT   = process.env.PORT || 8080;

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, content-type",
  "access-control-allow-methods": "GET, POST, OPTIONS",
};

http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, CORS);
    return res.end();
  }

  if (req.url.startsWith("/api")) {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = Buffer.concat(chunks);

    const fwd = {};
    for (const h of ["authorization", "content-type", "accept-encoding"]) {
      if (req.headers[h]) fwd[h] = req.headers[h];
    }

    try {
      const upstream = await fetch(TARGET + req.url, {
        method: req.method,
        headers: fwd,
        body: ["GET", "HEAD"].includes(req.method) ? undefined : body,
      });
      res.writeHead(upstream.status, {
        "content-type": upstream.headers.get("content-type") || "application/json",
        ...CORS,
      });
      res.end(Buffer.from(await upstream.arrayBuffer()));
    } catch (e) {
      res.writeHead(502, { "content-type": "application/json", ...CORS });
      res.end(JSON.stringify({ error: String(e) }));
    }
    return;
  }

  const file = req.url === "/" ? "/index.html" : req.url.split("?")[0];
  const p = path.join(__dirname, file);
  fs.readFile(p, (err, data) => {
    if (err) { res.writeHead(404); return res.end("Not found"); }
    const ct = p.endsWith(".html") ? "text/html; charset=utf-8"
             : p.endsWith(".js")   ? "application/javascript"
             : p.endsWith(".css")  ? "text/css"
             : "application/octet-stream";
    res.writeHead(200, { "content-type": ct });
    res.end(data);
  });
}).listen(PORT, () => console.log(`→ http://localhost:${PORT}`));
