# Neon Redline · MANHUNT preview

[Play the MANHUNT preview](https://neon-redline-manhunt-preview.pages.dev) · [Play the previous public release](https://neon-redline.pages.dev)

A single-player desktop WebGL 2 racing prototype set in Vanta City.

![Garage](public/preview.jpg)

Use Node 24 and npm. Run these commands in the project folder.

    npm ci
    npm run dev

Choose Free Roam for untimed exploration. Open World Map to select a pink race, amber MANHUNT arena or cyan garage. Drag to pan, scroll to zoom and select Navigate for the yellow route. A first district visit earns 300 CR and enables travel to its garage. Use Garage to repair low integrity.

In MANHUNT, pass the gates in order, collect the required rings and survive until the timer ends. Green rings restore integrity and boost. Avoid the red field within each red gate. Pressure rises if you miss gates or stop progressing. Capture or failure retains 15% of pending credits, abandonment retains none. Clear each heat to unlock the next.

| Input | Action |
|---|---|
| WASD or arrows | Accelerate, steer, brake or reverse |
| Space or Shift | Drift or boost |
| C / R | Cycle cameras / reset |
| F | Enter nearby unlocked event at pink beacon |
| M / P | Enlarge map / freeze photo view. Drag to orbit and press a key to resume |
| Escape | Pause or return |
| Standard gamepad | Triggers, left stick, buttons 0 and 1 for drift and boost |

Progress is browser and origin specific. Use Settings to export before changing hosts. No accounts, analytics or remote backups.

## Check a release

    npm run lint
    npm test
    npm run build
    npm run preview

In another terminal run npm run smoke with Google Chrome installed and port 4173 available. This uses a temporary profile and writes screenshots to /tmp. See [progress](PROGRESS.md), [deployment](DEPLOYMENT.md) and [remaining work](ROADMAP.md).
