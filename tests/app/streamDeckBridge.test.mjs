import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { StreamDeckBridge } from "../../src/streamDeckBridge.js";

test("Stream Deck bridge lists scenes and switches a registered scene", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "whoslive-streamdeck-"));
  let switched = "";
  const bridge = new StreamDeckBridge({
    dataDir: dir,
    getScenes: () => ({
      scenes: [
        { id: "camera", name: "Camera" },
        { id: "starting", name: "Starting Soon" }
      ],
      active: "camera"
    }),
    switchScene: (id) => {
      switched = id;
      return { ok: true, id };
    }
  });
  bridge.start();
  t.after(async () => bridge.stop());
  const config = JSON.parse(fs.readFileSync(bridge.configFile(), "utf8"));

  const scenes = await fetch(`http://127.0.0.1:${config.port}/v1/scenes`, {
    headers: { Authorization: `Bearer ${config.token}` }
  });
  assert.equal(scenes.status, 200);
  assert.deepEqual((await scenes.json()).scenes.map((scene) => scene.id), ["camera", "starting"]);

  const unauthorized = await fetch(`http://127.0.0.1:${config.port}/v1/scenes`);
  assert.equal(unauthorized.status, 401);

  const switchedResult = await fetch(`http://127.0.0.1:${config.port}/v1/scenes/switch`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ id: "starting" })
  });
  assert.equal(switchedResult.status, 200);
  assert.equal(switched, "starting");
});
