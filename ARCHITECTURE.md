# Vanta City preview architecture

## Simulation
The 120 Hz integrator in drive.ts owns vehicle state. Input sets throttle, yaw and braking targets. Mass, traction, rain, shoulder distance, drag, setup and condition influence acceleration and lateral velocity. Planar contacts project against the nearest spline envelope and remove outward normal speed. Damped pitch, roll and compression apply to the sprung body only. Wheel travel, camera heading and render position sample adjacent ticks. A single animation loop caps catch-up at 100 ms. Long stalls can slow game time.

## World
roads.ts defines 34 nodes and 60 sampled Catmull-Rom edges. A spatial hash indexes short segments by 80-unit cells. Routing uses repeated edge relaxation from the nearest edge. Six regions share a continuous height function. terrain.ts draws layered road strokes on 400-unit height-field tiles. Window towers and street props share instanced geometry by material. The nearest tiles load first, distant work spreads across frames, and discarded tiles release geometry, instance buffers and textures. Roads currently have one height at each coordinate.

## Events
race.ts converts node sequences into dense map lines and ordered checkpoint paths. Rival speed responds to upcoming curvature. MANHUNT updates token and hazard zones, rival pressure, integrity, time, capture and unbanked rewards. course.ts synchronizes scene objects and telemetry. map.ts draws the same graph, player, competitors, navigation and checkpoints.

## Storage
React and Zustand handle page transitions. save.ts stores a small versioned browser profile. Map version 2 preserves existing balances, vehicles and upgrades while archiving old route records separately. Race records use elapsed time, drift uses points and MANHUNT uses collected rings. No cross-origin synchronization. Export before changing hosts. Never trust local credits or times for online competition.

## Handling and navigation
drift.ts blends five phases at 120 Hz. A damped angular spring offsets the chassis from the travel frame. Throttle and steering shape slip, which feeds turn rate and lateral traction. Scoring uses the difference between the chassis and velocity bearings. The chase camera follows travel with a small chassis bias. trails.ts pools skid ribbons and smoke. practice.ts owns training zones and telemetry.

traffic.ts uses three contact circles per vehicle against the player and simplified yielding between ambient cars. Race guidance searches only the current interval of the dense spline. Each regular checkpoint maps to every tenth sample, with the final gate at the endpoint. The minimap and pavement arrows use those dense samples. Rank projects distance along the gate normal.

## Campaign
The arcade profile uses neon1. Road to Redline uses neon-road-v1. The active profile is a live module binding. The campaign cursor counts completed stages, separate from time and score records. Only the current invitation advances progression. Rival identity determines the model, paint and tuning history. A retry uses the active invitation. Tests cover save round trips, loss, sequence, rematch and rewards. Run node career-smoke.mjs in an isolated Playwright context to check garage separation, a race start and an upgraded opponent.
