import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";

const require = createRequire(import.meta.url);
const { hasSignature, unsignedBinaries, signEntries, electronSigningEntries } = require("../../scripts/unsigned-binaries.cjs");

/** A minimal Windows program or library header: 64-bit (or 32-bit), with or without a certificate table. */
function pe({ signed = false, bits = 64 } = {}) {
  const b = Buffer.alloc(1024);
  b.write("MZ", 0, "latin1");
  b.writeUInt32LE(0x80, 0x3c);
  b.writeUInt32LE(0x00004550, 0x80);
  b.writeUInt16LE(bits === 64 ? 0x20b : 0x10b, 0x80 + 24);
  const security = 0x80 + 24 + (bits === 64 ? 112 : 96) + 4 * 8;
  if (signed) {
    b.writeUInt32LE(0x300, security);
    b.writeUInt32LE(0x100, security + 4);
  }
  return b;
}

function engineFolder() {
  const dir = mkdtempSync(path.join(tmpdir(), "wl-osn-sign-"));
  mkdirSync(path.join(dir, "obs-plugins", "64bit"), { recursive: true });
  mkdirSync(path.join(dir, "data", "obs-plugins", "win-capture"), { recursive: true });
  writeFileSync(path.join(dir, "obs64.exe"), pe());
  writeFileSync(path.join(dir, "obs.dll"), pe());
  writeFileSync(path.join(dir, "obs_studio_client.node"), pe());
  writeFileSync(path.join(dir, "obs-plugins", "64bit", "win-capture.dll"), pe());
  writeFileSync(path.join(dir, "obs-plugins", "64bit", "d3dcompiler_47.dll"), pe({ signed: true }));
  writeFileSync(path.join(dir, "data", "obs-plugins", "win-capture", "graphics-hook32.dll"), pe({ signed: true, bits: 32 }));
  writeFileSync(path.join(dir, "data", "obs-plugins", "win-capture", "inject-helper64.exe"), pe({ signed: true }));
  writeFileSync(path.join(dir, "index.js"), "module.exports = {};\n");
  writeFileSync(path.join(dir, "notes.dll"), "not a program");
  return dir;
}

test("a signature is read from the program's own header, 64-bit and 32-bit", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "wl-pe-"));
  const write = (name, b) => (writeFileSync(path.join(dir, name), b), path.join(dir, name));
  assert.equal(hasSignature(write("a.dll", pe())), false);
  assert.equal(hasSignature(write("b.dll", pe({ signed: true }))), true);
  assert.equal(hasSignature(write("c.dll", pe({ signed: true, bits: 32 }))), true);
  assert.equal(hasSignature(write("d.dll", Buffer.from("hello"))), false);
});

test("every engine program and library without a signature is listed; signed ones and other files are not", () => {
  assert.deepEqual(unsignedBinaries(engineFolder()), ["obs-plugins/64bit/win-capture.dll", "obs.dll", "obs64.exe", "obs_studio_client.node"]);
  assert.deepEqual(unsignedBinaries(path.join(tmpdir(), "wl-no-such-folder")), []);
});

test("electron-builder gets each file in both separators", () => {
  assert.deepEqual(signEntries("obs-studio-node", ["obs.dll", "obs-plugins/64bit/win-capture.dll"]), [
    "obs-studio-node/obs.dll",
    "obs-studio-node\\obs.dll",
    "obs-studio-node/obs-plugins/64bit/win-capture.dll",
    "obs-studio-node\\obs-plugins\\64bit\\win-capture.dll",
  ]);
});

test("the build signs every unsigned engine library and keeps OBS's and Microsoft's signatures", () => {
  const work = mkdtempSync(path.join(tmpdir(), "wl-build-"));
  const vendor = path.join(work, "vendor", "obs-studio-node");
  mkdirSync(path.dirname(vendor), { recursive: true });
  const electron = path.join(work, "node_modules", "electron", "dist");
  mkdirSync(electron, { recursive: true });
  writeFileSync(path.join(electron, "electron.exe"), pe());
  // The config reads vendor/obs-studio-node from where electron-builder runs.
  for (const [rel, b] of [
    ["obs64.exe", pe()],
    ["obs.dll", pe()],
    ["obs_studio_client.node", pe()],
    ["obs-plugins/64bit/win-capture.dll", pe()],
    ["obs-plugins/64bit/d3dcompiler_47.dll", pe({ signed: true })],
    ["data/obs-plugins/win-capture/graphics-hook32.dll", pe({ signed: true, bits: 32 })],
    ["data/obs-plugins/win-capture/inject-helper64.exe", pe({ signed: true })],
  ]) {
    mkdirSync(path.dirname(path.join(vendor, rel)), { recursive: true });
    writeFileSync(path.join(vendor, rel), b);
  }
  const cwd = process.cwd();
  process.chdir(work);
  let cfg;
  try {
    const file = require.resolve("../../electron-builder.config.cjs");
    delete require.cache[file];
    cfg = require(file);
  } finally {
    process.chdir(cwd);
  }
  const ext = cfg.win.signExts;
  // electron-builder's own rule (WinPackager.shouldSignFile): a matching entry signs, a "!" entry skips, else .exe signs.
  const signs = (file) => (ext.some((e) => file.endsWith(e)) ? true : ext.some((e) => e.startsWith("!") && file.endsWith(e.slice(1))) ? false : file.endsWith(".exe"));
  const at = (rel) => `D:\\a\\studio\\release\\win-unpacked\\resources\\obs-studio-node\\${rel.split("/").join("\\")}`;
  for (const rel of ["obs.dll", "obs_studio_client.node", "obs-plugins/64bit/win-capture.dll", "obs64.exe"]) assert.equal(signs(at(rel)), true, rel);
  for (const rel of ["obs-plugins/64bit/d3dcompiler_47.dll", "data/obs-plugins/win-capture/graphics-hook32.dll", "data/obs-plugins/win-capture/inject-helper64.exe"]) assert.equal(signs(at(rel)), false, rel);
});

test("Windows packaging rejects a cold Electron install instead of silently signing no DLLs", () => {
  const dist = path.join(mkdtempSync(path.join(tmpdir(), "wl-electron-cold-")), "dist");
  assert.throws(() => electronSigningEntries(dist, "win32"), /npm run dist/);
  mkdirSync(dist);
  writeFileSync(path.join(dist, "ffmpeg.dll"), pe());
  assert.throws(() => electronSigningEntries(dist, "win32"), /npm run dist/, "partial install is not ready");
  writeFileSync(path.join(dist, "electron.exe"), pe());
  assert.deepEqual(electronSigningEntries(dist, "win32"), ["ffmpeg.dll"]);
});

test("Electron's own libraries that came unsigned are signed too, by their bare name next to the app", () => {
  const work = mkdtempSync(path.join(tmpdir(), "wl-build-"));
  const dist = path.join(work, "node_modules", "electron", "dist");
  mkdirSync(path.join(dist, "locales"), { recursive: true });
  writeFileSync(path.join(dist, "ffmpeg.dll"), pe());
  writeFileSync(path.join(dist, "vk_swiftshader.dll"), pe());
  writeFileSync(path.join(dist, "d3dcompiler_47.dll"), pe({ signed: true }));
  writeFileSync(path.join(dist, "electron.exe"), pe());
  writeFileSync(path.join(dist, "locales", "x.dll"), pe());
  const cwd = process.cwd();
  process.chdir(work);
  let cfg;
  try {
    const file = require.resolve("../../electron-builder.config.cjs");
    delete require.cache[file];
    cfg = require(file);
  } finally {
    process.chdir(cwd);
  }
  const ext = cfg.win.signExts;
  assert.ok(ext.includes("ffmpeg.dll") && ext.includes("vk_swiftshader.dll"));
  assert.ok(!ext.includes("d3dcompiler_47.dll"), "Microsoft's signature stays");
  assert.ok(!ext.some((e) => e.endsWith("x.dll") || e === "electron.exe"));
  // electron-builder checks the files next to the app by their bare name, then by their full path.
  const signs = (file) => (ext.some((e) => file.endsWith(e)) ? true : ext.some((e) => e.startsWith("!") && file.endsWith(e.slice(1))) ? false : file.endsWith(".exe"));
  assert.equal(signs("ffmpeg.dll"), true);
  assert.equal(signs("D:\\a\\studio\\release\\win-unpacked\\ffmpeg.dll"), true);
  assert.equal(signs("d3dcompiler_47.dll"), false);
});
