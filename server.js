const http = require("http");
const fs = require("fs");
const path = require("path");
const QRCode = require("qrcode");

const PORT = Number(process.env.PORT) || 3000;
const config = {
  url: process.env.MQTT_URL || "ws://localhost:15672/mqtt",
  username: process.env.MQTT_USERNAME || "guest",
  password: process.env.MQTT_PASSWORD || "guest",
  prefix: process.env.TOPIC_PREFIX || "touchwall",
};

const PUBLIC = path.join(__dirname, "public");
const MQTT_LIB = path.join(path.dirname(require.resolve("mqtt/package.json")), "dist", "mqtt.min.js");
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
};

function playUrl(req) {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/$/, "") + "/play";
  const proto = req.headers["x-forwarded-proto"] || "http";
  return `${proto}://${req.headers.host}/play`;
}

function sendFile(res, file) {
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404).end("Not found");
      return;
    }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
    res.end(data);
  });
}

const routes = {
  "/": (req, res) => sendFile(res, path.join(PUBLIC, "screen.html")),
  "/play": (req, res) => sendFile(res, path.join(PUBLIC, "play.html")),
  "/mqtt.min.js": (req, res) => sendFile(res, MQTT_LIB),
  "/config.js": (req, res) => {
    res.writeHead(200, { "Content-Type": TYPES[".js"], "Cache-Control": "no-store" });
    res.end(`window.TOUCHWALL = ${JSON.stringify({ ...config, playUrl: playUrl(req) })};`);
  },
  "/qr.svg": async (req, res) => {
    const svg = await QRCode.toString(playUrl(req), { type: "svg", margin: 1 });
    res.writeHead(200, { "Content-Type": TYPES[".svg"] });
    res.end(svg);
  },
};

http
  .createServer((req, res) => {
    const { pathname } = new URL(req.url, "http://x");
    const route = routes[pathname];
    if (route) return route(req, res);
    const file = path.normalize(path.join(PUBLIC, pathname));
    if (!file.startsWith(PUBLIC)) return res.writeHead(403).end();
    sendFile(res, file);
  })
  .listen(PORT, () => {
    console.log(`Big screen: http://localhost:${PORT}/`);
    console.log(`Phones:     http://localhost:${PORT}/play`);
    console.log(`Broker:     ${config.url} (topic prefix "${config.prefix}")`);
  });
