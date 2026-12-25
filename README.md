# Neon Redline 0.1

[Play the public preview](https://neon-redline.pages.dev)

A single-player desktop WebGL 2 racing prototype set in Vanta City.

![Garage](public/preview.jpg)

Use Node 24 and npm. Run these commands in the project folder.

    npm ci
    npm run dev

Open the local URL printed by Vite. Select Quick Race and hold W through the countdown. Use Shift after starting to boost. Enter Events for corners and timed challenges. Slow down before an intersection, turn into the marked street and follow the teal map line. Reset at the previous checkpoint if stuck.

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
