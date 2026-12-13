import { action, KeyDownEvent, SingletonAction } from "@elgato/streamdeck";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

function recordingsFolder(): string {
  const userProfile = process.env.USERPROFILE;
  if (!userProfile) throw new Error("USERPROFILE is not available");
  return path.join(userProfile, "Videos", "WhosLive Studio");
}

@action({ UUID: "com.whoslive.streamdeck.open-recordings" })
export class OpenRecordingsFolder extends SingletonAction {
  override async onKeyDown(_ev: KeyDownEvent): Promise<void> {
    const folder = recordingsFolder();
    mkdirSync(folder, { recursive: true });
    const child = spawn("explorer.exe", [folder], {
      detached: true,
      stdio: "ignore",
      windowsHide: true
    });
    child.unref();
  }
}
