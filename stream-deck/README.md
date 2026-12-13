# WhosLive Studio Stream Deck Plugin

The plugin provides an **Open recordings folder** Stream Deck action.

Pressing the key creates `Videos\WhosLive Studio` if needed, then opens it in File Explorer.

The plugin also provides **Switch scene**. WhosLive Studio registers its current scenes with the desktop app;
the property inspector refreshes the available scene list, and pressing the key switches the selected scene.

Studio exposes the scene bridge through `whosliveDesktop.scenes`:

```js
await whosliveDesktop.scenes.register({
  scenes: [{ id: "camera", name: "Camera" }],
  active: "camera"
});
whosliveDesktop.scenes.onSwitch((sceneId) => {
  // Apply the scene by id in Studio.
});
```

## Development

Requirements:

- Windows 10 or later
- Node.js 24 or later
- Stream Deck 7.1 or later

```powershell
Set-Location "C:\github projects\whoslive-studio-desktop\stream-deck\com.whoslive.streamdeck.sdPlugin"
npm install
npm run build
streamdeck validate .
```

## Install locally

```powershell
streamdeck link "C:\github projects\whoslive-studio-desktop\stream-deck\com.whoslive.streamdeck.sdPlugin"
```

## Install as a package

```powershell
streamdeck pack "C:\github projects\whoslive-studio-desktop\stream-deck\com.whoslive.streamdeck.sdPlugin" --output "C:\github projects\whoslive-studio-desktop\release" --force
```

The packaged installer is [com.whoslive.streamdeck.streamDeckPlugin](../release/com.whoslive.streamdeck.streamDeckPlugin).
