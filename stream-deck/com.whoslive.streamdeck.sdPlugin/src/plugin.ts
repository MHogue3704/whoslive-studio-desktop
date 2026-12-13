import streamDeck from "@elgato/streamdeck";
import { OpenRecordingsFolder } from "./actions/open-recordings-folder";
import { SwitchScene } from "./actions/switch-scene";

streamDeck.actions.registerAction(new OpenRecordingsFolder());
streamDeck.actions.registerAction(new SwitchScene());
streamDeck.connect();
