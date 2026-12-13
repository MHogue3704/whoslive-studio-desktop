import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";

export const STREAM_DECK_PORT = 48127;
export const STREAM_DECK_BETA_PORT = 48128;

export class StreamDeckBridge {
  constructor({ dataDir, getScenes, switchScene, port = STREAM_DECK_PORT }) {
    this.dataDir = dataDir;
    this.getScenes = getScenes;
    this.switchScene = switchScene;
    this.port = port;
    this.token = randomBytes(24).toString("base64url");
    this.server = null;
  }

  configFile() {
    return path.join(this.dataDir, "streamdeck.json");
  }

  start() {
    if (this.server) return this.server;
    this.server = http.createServer((req, res) => this.handle(req, res));
    this.server.on("clientError", (_err, socket) => socket.destroy());
    this.server.listen(this.port, "127.0.0.1");
    fs.mkdirSync(this.dataDir, { recursive: true });
    fs.writeFileSync(this.configFile(), JSON.stringify({
      port: this.port,
      token: this.token
    }, null, 2));
    return this.server;
  }

  stop() {
    try {
      fs.rmSync(this.configFile(), { force: true });
    } catch {
      // The app can shut down even if config cleanup fails.
    }
    const server = this.server;
    this.server = null;
    if (!server) return Promise.resolve();
    return new Promise((resolve) => server.close(() => resolve()));
  }

  authorized(req) {
    return req.headers.authorization === `Bearer ${this.token}`;
  }

  handle(req, res) {
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Cache-Control", "no-store");
    if (req.socket.remoteAddress !== "127.0.0.1" && req.socket.remoteAddress !== "::1" && req.socket.remoteAddress !== "::ffff:127.0.0.1") {
      res.statusCode = 403;
      res.end(JSON.stringify({ error: "Loopback only" }));
      return;
    }
    if (!this.authorized(req)) {
      res.statusCode = 401;
      res.end(JSON.stringify({ error: "Unauthorized" }));
      return;
    }
    const url = new URL(req.url || "/", `http://127.0.0.1:${this.port}`);
    if (req.method === "GET" && url.pathname === "/v1/scenes") {
      res.end(JSON.stringify(this.getScenes()));
      return;
    }
    if (req.method === "POST" && url.pathname === "/v1/scenes/switch") {
      let body = "";
      req.setEncoding("utf8");
      req.on("data", (chunk) => {
        body += chunk;
        if (body.length > 4096) req.destroy();
      });
      req.on("end", () => {
        let payload;
        try {
          payload = JSON.parse(body);
        } catch {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: "Invalid JSON" }));
          return;
        }
        const id = typeof payload?.id === "string" ? payload.id.trim().slice(0, 200) : "";
        if (!id) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: "A scene id is required" }));
          return;
        }
        const result = this.switchScene(id);
        res.statusCode = result.ok ? 200 : 404;
        res.end(JSON.stringify(result));
      });
      return;
    }
    res.statusCode = 404;
    res.end(JSON.stringify({ error: "Not found" }));
  }
}
