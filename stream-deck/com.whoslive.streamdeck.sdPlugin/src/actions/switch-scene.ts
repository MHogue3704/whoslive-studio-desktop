import {
  action,
  KeyDownEvent,
  PropertyInspectorDidAppearEvent,
  SendToPluginEvent,
  SingletonAction,
  WillAppearEvent
} from "@elgato/streamdeck";
import streamDeck from "@elgato/streamdeck";
import { getWhosLiveScenes, switchWhosLiveScene } from "../whoslive-api";

type SwitchSceneSettings = {
  sceneId?: string;
  sceneName?: string;
};

@action({ UUID: "com.whoslive.streamdeck.switch-scene" })
export class SwitchScene extends SingletonAction<SwitchSceneSettings> {
  override async onWillAppear(ev: WillAppearEvent<SwitchSceneSettings>): Promise<void> {
    if (!ev.action.isKey()) return;
    const name = ev.payload.settings.sceneName?.trim();
    if (name) await ev.action.setTitle(name);
  }

  override async onKeyDown(ev: KeyDownEvent<SwitchSceneSettings>): Promise<void> {
    const id = ev.payload.settings.sceneId?.trim();
    if (!id) {
      await ev.action.showAlert();
      return;
    }
    if (await switchWhosLiveScene(id)) await ev.action.showOk();
    else await ev.action.showAlert();
  }

  override async onPropertyInspectorDidAppear(
    ev: PropertyInspectorDidAppearEvent<SwitchSceneSettings>
  ): Promise<void> {
    await this.sendScenesToInspector();
  }

  override async onSendToPlugin(
    ev: SendToPluginEvent<{ sceneId?: string; sceneName?: string; type?: string }, SwitchSceneSettings>
  ): Promise<void> {
    const payload = ev.payload;
    if (typeof payload?.sceneId === "string") {
      await ev.action.setSettings({
        sceneId: payload.sceneId,
        sceneName: typeof payload.sceneName === "string" ? payload.sceneName : payload.sceneId
      });
      if (ev.action.isKey()) {
        await ev.action.setTitle(typeof payload.sceneName === "string" ? payload.sceneName : payload.sceneId);
      }
      return;
    }
    await this.sendScenesToInspector();
  }

  private async sendScenesToInspector(): Promise<void> {
    try {
      const data = await getWhosLiveScenes();
      await streamDeck.ui.sendToPropertyInspector({
        type: "scenes",
        scenes: data.scenes,
        active: data.active
      });
    } catch {
      await streamDeck.ui.sendToPropertyInspector({
        type: "scenes",
        scenes: [],
        active: ""
      });
    }
  }
}
