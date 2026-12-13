import { test } from "node:test";
import assert from "node:assert/strict";
import { STUDIO_SELECTION_CSS } from "../../src/selectionChrome.js";

test("in the app, the page's own selection box is hidden only where OBS draws one: the main picture's live preview", () => {
  const rules = STUDIO_SELECTION_CSS.split("\n");
  assert.ok(rules.length >= 4);
  // Only while OBS's preview is up (the page's hole for it), and only in the main picture's editor: the browser
  // version and the vertical picture keep the page's box.
  for (const r of rules) assert.ok(r.startsWith('[data-native-hole] [data-editor=""] '), r);
  assert.ok(rules.some((r) => r.includes("[data-selection]{border-color:transparent!important}")));
  // The handles stay where they are and still take the mouse (OBS draws its own over them): hidden by opacity only.
  const handles = rules.find((r) => r.includes("[data-handle]{"));
  assert.match(handles, /opacity:0!important/);
  assert.doesNotMatch(handles, /display|visibility|pointer-events/);
  // The name tag and the snap lines go too.
  assert.ok(rules.some((r) => r.includes("span:not([data-handle]){visibility:hidden!important}")));
  assert.ok(rules.some((r) => r.includes("[data-snap-guide]{visibility:hidden!important}")));
});
