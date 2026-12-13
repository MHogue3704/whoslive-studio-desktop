import fs from "node:fs";
import path from "node:path";

type BridgeConfig = { port: number; token: string };

export type WhosLiveScene = { id: string; name: string };

function appDataDir(): string {
  return process.env.APPDATA || path.join(process.env.USERPROFILE || "", "AppData", "Roaming");
}

export function readBridgeConfig(): BridgeConfig | null {
  const root = appDataDir();
  const candidates = [
    path.join(root, "WhosLive Studio", "streamdeck.json"),
    path.join(root, "WhosLive Studio Beta", "streamdeck.json")
  ];
  try {
    for (const name of fs.readdirSync(root)) {
      if (/^whoslive/i.test(name)) candidates.push(path.join(root, name, "streamdeck.json"));
    }
  } catch {
    // The app may not be running or APPDATA may be unavailable.
  }
  for (const file of [...new Set(candidates)]) {
    try {
      const config = JSON.parse(fs.readFileSync(file, "utf8"));
      if (Number.isInteger(config.port) && typeof config.token === "string") {
        return { port: config.port, token: config.token };
      }
    } catch {
      // Try the next WhosLive data directory.
    }
  }
  return null;
}

export async function getWhosLiveScenes(): Promise<{ scenes: WhosLiveScene[]; active: string }> {
  const config = readBridgeConfig();
  if (!config) return { scenes: [], active: "" };
  const response = await fetch(`http://127.0.0.1:${config.port}/v1/scenes`, {
    headers: { Authorization: `Bearer ${config.token}` },
    signal: AbortSignal.timeout(1500)
  });
  if (!response.ok) throw new Error(`WhosLive returned ${response.status}`);
  const data = await response.json() as { scenes?: unknown; active?: unknown };
  return {
    scenes: Array.isArray(data.scenes) ? data.scenes : [],
    active: typeof data.active === "string" ? data.active : ""
  };
}

export async function switchWhosLiveScene(id: string): Promise<boolean> {
  const config = readBridgeConfig();
  if (!config || !id) return false;
  const response = await fetch(`http://127.0.0.1:${config.port}/v1/scenes/switch`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ id }),
    signal: AbortSignal.timeout(1500)
  });
  return response.ok;
}
