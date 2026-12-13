// One config for both channels (channels.json), picked by WL_CHANNEL like build.mjs.
// Prod keeps 0.1.1's appId and GitHub "latest" feed, so installed copies update in place. Dev is its own app whose
// feed is the fixed "dev" pre-release, so both can be installed side by side.
const channels = require("./channels.json");

const fs = require("fs");
const path = require("path");

const key = process.env.WL_CHANNEL === "prod" ? "prod" : "dev";
// OBS's engine (obs-studio-node, fetched by scripts/fetch-osn.mjs) goes next to the app, outside the asar: it is a
// native module with its own executables. Builds without it are the browser-engine app they always were.
const withEngine = fs.existsSync("vendor/obs-studio-node/obs64.exe");
// The engine's libraries that came unsigned (scripts/unsigned-binaries.cjs): signed as ours, or Windows' Smart App
// Control may block one and the engine doesn't start, or starts without capture or overlays. Its programs (.exe) are
// signed as ours anyway, except the game-capture helpers below.
const { unsignedBinaries, signEntries } = require("./scripts/unsigned-binaries.cjs");
const engineLibraries = withEngine ? signEntries("obs-studio-node", unsignedBinaries("vendor/obs-studio-node").filter((f) => !/\.exe$/i.test(f))) : [];
// Electron's own libraries next to WhosLive Studio.exe that come unsigned (ffmpeg.dll and the graphics fallbacks), read
// from the Electron npm installed (the same version electron-builder packs): signed as ours too, for the same reason.
// npm puts no Electron files on disk until something first asks for them, and a release build never runs Electron, so
// the config asks: requiring the package downloads them, or fails the build, instead of finding nothing to sign.
// electron-builder names the files next to the app by their bare name.
const electronDist = path.dirname(require(require.resolve("electron", { paths: [process.cwd()] })));
const electronLibraries = unsignedBinaries(electronDist).filter((f) => !f.includes("/") && /\.dll$/i.test(f));
const ch = channels[key];
const owner = "WhosLive0707";
const repo = "whoslive-studio-desktop";

module.exports = {
  appId: ch.appId,
  productName: ch.productName,
  directories: { output: "release", buildResources: "assets" },
  files: ["dist/**/*", "package.json"],
  // The app's license, the installer's license page and every third-party notice ship next to WhosLive Studio.exe
  // (LICENSES/: THIRD-PARTY-NOTICES.txt, the license texts, components.json). Electron adds LICENSE.electron.txt and
  // LICENSES.chromium.html itself.
  extraFiles: [{ from: "LICENSE", to: "LICENSE.txt" }, "AGREEMENT.txt", { from: "LICENSES", to: "LICENSES" }],
  ...(withEngine ? { extraResources: [{ from: "vendor/obs-studio-node", to: "obs-studio-node", filter: ["**/*", "!**/*.pdb"] }] } : {}),
  extraMetadata: { name: ch.name, productName: ch.productName },
  win: {
    target: [{ target: "nsis", arch: ["x64"] }],
    icon: "assets/icon.png",
    // OBS's game-capture helpers keep OBS's own signature. They inject into games, and antivirus trusts them by OBS's
    // signature and hashes; re-signed as ours they look like a new, unknown injector (Norton flagged it). Everything
    // else that is an .exe is signed as ours, and so is every library (engine or Electron) that came unsigned.
    signExts: [...engineLibraries, ...electronLibraries, "!inject-helper32.exe", "!inject-helper64.exe", "!get-graphics-offsets32.exe", "!get-graphics-offsets64.exe"],
    // Signed with Azure Artifact Signing; electron-builder reads AZURE_TENANT_ID, AZURE_CLIENT_ID and AZURE_CLIENT_SECRET from the environment.
    azureSignOptions: {
      publisherName: "WhosLive Inc.",
      endpoint: "https://eus.codesigning.azure.net",
      codeSigningAccountName: "whoslivesigning",
      certificateProfileName: "WhosLiveStudio",
    },
  },
  // "always": a fresh install or reinstall puts the desktop shortcut back, even if it was lost before.
  // include: closes only what runs from this install folder, OBS's engine included (assets/installer.nsh).
  nsis: { artifactName: ch.artifact, license: "AGREEMENT.txt", createDesktopShortcut: "always", include: "assets/installer.nsh" },
  // The official app can't be run as plain Node or with a debugger (Electron fuses, set before signing). Beta keeps
  // them: diagnosing a creator's PC needs DevTools there.
  ...(key === "prod" ? { electronFuses: { runAsNode: false, enableNodeOptionsEnvironmentVariable: false, enableNodeCliInspectArguments: false } } : {}),
  detectUpdateChannel: false,
  publish:
    key === "prod"
      ? { provider: "github", owner, repo, releaseType: "release" }
      : { provider: "generic", url: `https://github.com/${owner}/${repo}/releases/download/dev` },
};
