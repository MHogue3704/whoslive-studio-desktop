// The engine files that come without a signature: most of obs-studio-node's DLLs, its .node, CEF and the encoders.
// Windows' Smart App Control (App Control) blocks unsigned files it doesn't know, and which one it blocks changes from
// one start to the next. On one creator's PC it blocked obs-browser.dll (no overlays), then a file OBS needs to start at
// all ("The app's engine couldn't start"), then win-capture.dll (no display, window or game capture). A file signed by
// a trusted publisher is let through. electron-builder.config.cjs signs exactly these as ours; files that came signed
// (OBS's game-capture helpers, Microsoft's DLLs) keep their maker's signature.
const fs = require("fs");
const path = require("path");

/** Windows programs and libraries: what Windows checks a signature on before it runs or loads one. */
const BINARY = /\.(dll|exe|node)$/i;

/** "signed" or "unsigned" for a Windows program or library (by the certificate table in its header), null for any
 *  other file. */
function signature(file) {
  const fd = fs.openSync(file, "r");
  try {
    const read = (at, n) => {
      const b = Buffer.alloc(n);
      return fs.readSync(fd, b, 0, n, at) === n ? b : null;
    };
    const dos = read(0, 64);
    if (!dos || dos.readUInt16LE(0) !== 0x5a4d) return null;
    const pe = dos.readUInt32LE(0x3c);
    const head = read(pe, 24 + 2);
    if (!head || head.readUInt32LE(0) !== 0x00004550) return null;
    // The security directory (the fifth data directory) of a 64-bit (0x20b) or 32-bit optional header.
    const dirs = pe + 24 + (head.readUInt16LE(24) === 0x20b ? 112 : 96);
    const security = read(dirs + 4 * 8, 8);
    return security && security.readUInt32LE(4) > 0 ? "signed" : "unsigned";
  } finally {
    fs.closeSync(fd);
  }
}

/** True when the file is a Windows program or library that carries a signature. */
function hasSignature(file) {
  return signature(file) === "signed";
}

/** Paths (relative to root, forward slashes) of the programs and libraries under root that carry no signature. */
function unsignedBinaries(root) {
  const out = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else if (e.isFile() && BINARY.test(e.name) && signature(full) === "unsigned") out.push(path.relative(root, full).split(path.sep).join("/"));
    }
  };
  if (fs.existsSync(root)) walk(root);
  return out.sort();
}

/**
 * electron-builder's signExts entries for those files: electron-builder signs a copied file when its path ends with
 * an entry, and compares paths as the OS writes them, so each file is named in both separators.
 */
function signEntries(prefix, files) {
  return files.flatMap((f) => [`${prefix}/${f}`, `${prefix}\\${f.split("/").join("\\")}`]);
}

/** Signing rules for the root DLLs from the same Electron version the app packages. */
function electronSigningEntries(root, platform = process.platform) {
  // npm ci installs the package, not the binary. Do not let a Windows build silently sign zero DLLs on a cold runner.
  if (platform === "win32" && !fs.existsSync(path.join(root, "electron.exe"))) {
    throw new Error("Electron’s Windows binaries are missing. Run npm run dist to fetch them before signing.");
  }
  return unsignedBinaries(root).filter((f) => !f.includes("/") && /\.dll$/i.test(f));
}

module.exports = { hasSignature, unsignedBinaries, signEntries, electronSigningEntries };
