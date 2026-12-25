# Game architecture

React renders menus on Zustand page transitions. The animation loop owns the Three.js scene, camera, audio, gamepad polling and imperative HUD updates. The garage uses a planar reflector. Seeded city meshes merge by material to reduce submissions. All streets follow a 120-unit grid.

drive.ts advances at 120 Hz, rotating a forward and lateral velocity into world coordinates and resolving blocked cells. A frame contributes at most 100 ms, so prolonged stalls slow simulation. race.ts reads positions and advances only the current gate within 14 units. Opponents follow lane-offset polylines with constant pace. course.ts projects this state to gates, rival cars and a rotating map. Add axis-aligned 120-unit legs to the event array. Keep save records aligned by index and migrate them before reordering routes.

save.ts uses localStorage because the versioned JSON is small. Missing fields inherit defaults. A malformed stored save falls back to a new career. Local records are editable and unsuitable for competitive ranking.

For future online play, split the main loop into tick-indexed input and snapshot adapters, validate races and rewards on an authoritative server, use stable route IDs and versioned ghosts, then add authenticated saves with revision checks. Never trust imported credits or times for leaderboards.
