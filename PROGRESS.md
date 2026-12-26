# Phase 1
Empty workspace initialized. npm audit reported zero vulnerabilities. Custom planar fixed step controller for grid roads.

First production Chrome run reached 38 km/h in free roam. Reviewed screenshots and separated control hints from telemetry. The initial exact-name Playwright selector timed out, corrected to text targeting. Boost and collision test passed.

## Phases 2–5, reduced scope
Five routes, fixed pace rivals, ordered gates, timed security beam challenge, minimap, six related trims, paint, engine, local records and settings integrated. Production Chrome completed Pulse in 17.57 seconds and retained 400 CR and level 1 engine after reload. Four simulation tests passed. Sound generated music but local delivery failed including recovery. No music bundled.

## Phase 6 and release preparation

Six Vitest cases passed. Production Chrome smoke passed with free roam, camera and map input, pause, race victory, purchase, reload, graphics and volume controls and circuit start. Screenshots inspected. A 15-frame free-roam sample at 1200 × 750 measured 62.4 FPS. This is not a sustained hardware benchmark. Vite flags the single JavaScript chunk above 500 kB. Biome reports non-blocking diagnostics. Other engines, controllers, full circuits and backup dialogs remain unverified.

Known limitations include camera clipping, repetitive streets, non-contact rivals and a shared chassis. See ROADMAP.md for scope cuts.

## Phase 7 · public preview

Published [source](https://github.com/FerrariSF-75/neon-redline) and [production](https://neon-redline.pages.dev). The main workflow passed. GitHub and Cloudflare are connected. Production Chrome smoke passed including sprint victory, engine upgrade persistence after reload, settings and circuit start. Verified HTTP redirect, HTTPS 200, security headers, gzip, immutable hashed asset caching and sitemap. No custom domain or search ownership verification. Next verify a separate preview build and complete the cross-browser checks.

## Handling audit
Single RAF and 120 Hz loop confirmed. Previously sampled unsmoothed ticks, adjusted camera after aiming and reversed tangential velocity on contact. No rigid body, mesh contacts or suspension existed. Added interpolation, body springs and normal-only contact resolution. Nine tests passed.

## Road foundation
53 spline edges link 30 nodes across six districts. Pinned spline endpoints after a floating point mismatch. Connectivity and clearance tests passed. Tiled height field and instanced scenery replace the grid. Legacy event definitions still require migration.

## Events and MANHUNT
Repaired disconnected center spokes and finish tie handling uncovered by event tests. 12 cases pass. Local production Chrome sample measured 60.9 FPS over 60 frames. Checked steering, map, sprint start and stationary Patrol capture after 23.4 s with persisted statistics. Reviewed screenshots and hid nearby discovery beams to prevent camera obstruction. Pursuit score could not be saved after recovery.

## Tuning and streaming
Added a downtown rotary, pooled rain and tire effects, a warning drone, damage feedback and timed saves. Calibrated pressure against ten identical scenario seeds on Nightmare with an upgraded car. The objective controller escaped once and the centerline controller never escaped. Tested other vehicles in Patrol. Measured 57.4 FPS over a later 60-frame sample. Reviewed all six district views and Blackout. No human difficulty certification.

## Preview validation
16 Vitest cases passed plus strict compilation and production bundling. Biome completed with non-blocking warnings. Browser coverage uses a disposable test profile for high heat and unlocked travel. An initial test fixture was overwritten by pagehide, fixed by loading the fixture before application startup. The main production deployment remains separate.

## Public feature preview
[Play MANHUNT](https://neon-redline-manhunt-preview.pages.dev) runs the direct-upload build of 07faa2a. GitHub CI passed. Cloudflare reported the production project disconnected from Git, so its configuration was left untouched. Future pushes do not update the separate preview automatically.

The initial public request returned 522. After provisioning, HTTPS returned 200 and all four bundled assets matched local files byte for byte. A clean-profile Chrome run passed free roam, steering, map, race launch, capture, persistent statistics, a Blackout fixture, abandonment and travel to five other garages. Sample rate was 60.9 FPS for 60 frames. The original production bundle was unchanged. Human playtesting, all-course browser finishes and multi-browser profiling remain open.

## Drift preview verification
The former handbrake lost speed quickly. Automatic grip then cancelled the slide. Replaced it with a blended controller and tested keyboard initiation, countersteer, transitions, release, impacts and 30–144 Hz render schedules. Route tests step through the dense centerline of 16 non-pursuit events. These check registration and guidance, not human completion times. Chrome scripts cover gameplay separately.
