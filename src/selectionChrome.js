// Studio's page in the app: while OBS's own preview is up (the page leaves it a hole), OBS draws the selected layer's
// box and handles itself, as in OBS (engine/host.js, syncSelectionBox). The page draws a selection box of its own for
// the browser version; in the app it showed as a second border around OBS's. The app hides that one: its outline,
// handles, name tag and snap lines. Its handles stay where they are, unseen, so OBS's corner handles still resize.
// Only the main picture: OBS draws no box in the vertical one.

const MAIN = '[data-native-hole] [data-editor=""]';

export const STUDIO_SELECTION_CSS = [
  `${MAIN} [data-selection]{border-color:transparent!important}`,
  `${MAIN} [data-selection]>[data-handle]{opacity:0!important}`,
  `${MAIN} [data-selection]>span:not([data-handle]){visibility:hidden!important}`,
  `${MAIN} [data-snap-guide]{visibility:hidden!important}`,
].join("\n");
