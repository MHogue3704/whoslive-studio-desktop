// OBS's own program (obs64.exe) starts before anything else in the engine, and obs-studio-node's IPC.host says how
// that went: 0 when it answered, else why it didn't (its EIPCError, or the Windows exit status of obs64.exe).
// Any obs-studio-node call after a failed start ends the engine's whole process on the spot (it exits(1) when it has
// no connection), which left only "The engine stopped" and no reason. The engine stops before that call instead.

export const HOST_VERSION_MISMATCH = 252;
/** Windows wouldn't run obs64.exe, or it closed without a word (an antivirus is the usual cause). */
export const HOST_OTHER_ERROR = 253;
export const HOST_MISSING_DEPENDENCY = 254;
/** STATUS_DLL_NOT_FOUND: a Windows file obs64.exe loads at its start isn't on the PC. */
const STATUS_DLL_NOT_FOUND = 0xc0000135;

/** The code as it's written in the message: Windows crash statuses in hex, as Windows itself shows them. */
export function hostCodeText(code) {
  const n = Number(code) >>> 0;
  return n >= 0x80000000 ? `0x${n.toString(16).toUpperCase()}` : String(n);
}

/** What went wrong, for the app's log and support. Studio's page shows its own fixed text for every start failure. */
export function hostError(code) {
  const n = Number(code) >>> 0;
  const tag = `[obs64 ${hostCodeText(n)}]`;
  if (n === HOST_MISSING_DEPENDENCY || n === STATUS_DLL_NOT_FOUND)
    return `Part of the engine is missing: a Windows file obs64.exe needs isn't on this PC. Reinstall WhosLive Studio. ${tag}`;
  if (n === HOST_VERSION_MISMATCH) return `The engine's files don't match each other. Reinstall WhosLive Studio. ${tag}`;
  if (n === HOST_OTHER_ERROR) return `Windows didn't let the engine (obs64.exe) start, or it closed at once. An antivirus blocking it is the usual cause. ${tag}`;
  if (n >= 0xc0000000) return `The engine (obs64.exe) crashed as it started. ${tag}`;
  return `The engine (obs64.exe) closed as it started. ${tag}`;
}

/** IPC.host's result: true when obs64.exe answered (0; an obs-studio-node that returns nothing counts as answered). */
export function hostStarted(code) {
  return code === undefined || code === null || Number(code) === 0;
}
