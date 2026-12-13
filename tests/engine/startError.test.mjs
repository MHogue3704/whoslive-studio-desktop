import { test } from "node:test";
import assert from "node:assert/strict";
import { hostCodeText, hostError, hostStarted } from "../../src/engine/startError.js";

test("obs64.exe answered: 0, or an obs-studio-node that returns nothing", () => {
  assert.equal(hostStarted(0), true);
  assert.equal(hostStarted(undefined), true);
  assert.equal(hostStarted(null), true);
  assert.equal(hostStarted(253), false);
  assert.equal(hostStarted(-1073741515), false);
});

test("each reason obs64.exe didn't start reads plainly and carries its code", () => {
  assert.match(hostError(253), /antivirus.*\[obs64 253\]$/);
  assert.match(hostError(254), /^Part of the engine is missing: .*\[obs64 254\]$/);
  assert.match(hostError(252), /don't match.*\[obs64 252\]$/);
  assert.match(hostError(7), /closed as it started\. \[obs64 7\]$/);
});

test("Windows statuses read in hex, signed or not, as Windows shows them", () => {
  assert.equal(hostCodeText(-1073741819), "0xC0000005");
  assert.equal(hostCodeText(3221225477), "0xC0000005");
  assert.match(hostError(-1073741819), /crashed as it started\. \[obs64 0xC0000005\]$/);
  // STATUS_DLL_NOT_FOUND straight from Windows is the same missing file as obs-studio-node's 254.
  assert.match(hostError(-1073741515), /^Part of the engine is missing: .*\[obs64 0xC0000135\]$/);
});

test("no message trips Studio's page into a wrong kind: none has '(code N)' or '(exit N)'", () => {
  for (const c of [252, 253, 254, 7, -1073741819, -1073741515]) assert.doesNotMatch(hostError(c), /\((code|exit)\s+-?\d+\)/);
});
