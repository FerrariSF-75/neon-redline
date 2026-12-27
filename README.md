# Neon Redline · MANHUNT preview

[Play the MANHUNT preview](https://neon-redline-manhunt-preview.pages.dev) · [Play the previous public release](https://neon-redline.pages.dev)

A single-player desktop WebGL 2 racing prototype set in Vanta City.

![Garage](public/preview.jpg)

Use Node 24 and npm. Run these commands in the project folder.

    npm ci
    npm run dev

Choose Free Roam for untimed exploration. Open World Map to select a pink race, amber MANHUNT arena or cyan garage. Drag to pan, scroll to zoom and select Navigate for the yellow route. A first district visit earns 300 CR and enables travel to its garage. Free roam keeps collision forces and has no damage. At signalized junctions civilian cars queue and turn on green. Racers can pass the queues and still collide with traffic.

In MANHUNT, pass the gates in order, collect the required rings and survive until the timer ends. Green rings restore integrity and boost. Avoid the red field within each red gate. Pressure rises if you miss gates or stop progressing. Capture or failure retains 15% of pending credits, abandonment retains none. Clear each heat to unlock the next.

| Input | Action |
|---|---|
| WASD or arrows | Accelerate, steer, brake or reverse |
| Space or Shift | Drift or boost |
| C / R | Cycle cameras / reset |
| F | Enter nearby unlocked event at pink beacon |
| M / P | Enlarge map / freeze photo view. Drag to orbit and press a key to resume |
| Backspace or Escape | Pause or go back. Backspace keeps fullscreen active. |
| G | Toggle stability assist while driving |
| T | Begin a 60-second score attack in the drift arena |
| Standard gamepad | Triggers, left stick, buttons 0 and 1 for drift and boost |

Progress is browser and origin specific. Use Settings to export before changing hosts. No accounts, analytics or remote backups.

## Check a release

    npm run lint
    npm test
    npm run build
    npm run preview

In another terminal run npm run smoke with Google Chrome installed and port 4173 available. This uses a temporary profile and writes screenshots to /tmp. See [progress](PROGRESS.md), [deployment](DEPLOYMENT.md) and [remaining work](ROADMAP.md).

## Drift and race preview

Open Garage, choose a vehicle, cycle Setup and enter Drift arena. Apply setup saves a tune to an owned car. Practice is damage-free. Press R to reset or Backspace to return. Sport is the default assist.

Accelerate with W past 40 km/h. Tap Space while holding A or D, then keep throttle and steering to carry the slide. Brief opposite input reduces angle. Hold it to switch direction. Release steering and throttle to regain grip. DRIFTING shows signed slip. SCORING means the speed, turn and angle qualify. Link turns before the multiplier expires and slide 45 m inside a marked practice ring for a bonus.

In events, follow cyan road arrows to the next gate. The map traces the remaining road. RETURN TO GATE points back to a missed checkpoint. R resets at the previous gate.

Run npm test and npm run build. With npm run preview on port 4173 and Chrome installed, run node smoke.mjs, node drift-smoke.mjs and node arena-smoke.mjs.

## Road to Redline

Choose Career · Road to Redline for the six-chapter single-player campaign. The Kairo S2 starts at 100 HP with 350 CR. Open the phone to accept the current invitation or rematch a defeated racer. Start with a 300-point drift run and finish Switchback before the timer expires. Powerline accepts a podium. Later races require first place.

Winning a district finale awards its car. Choose it from the career garage. The final championship awards ice paint. Engine upgrades cost 600 CR. After any event or on return to the career hub, the car automatically regains 100 HP and all damaged parts for free. Pausing or resetting to a checkpoint keeps the damage.

Day events reduce police heat. Night races raise heat and award 400 extra credits for a win. Heat influences the next pursuit. An escape lowers heat. Pursuits and race pressure are independent of reputation.

Progress is local to this browser. Career has its own Export and Import actions and storage slot, separate from arcade settings and garage data. Rematches upgrade each rival through four tuning levels and leave the chapter position unchanged.

In the drift lab, press M to open the arena map. Choose a letter to track an area or start at its approach. The same letters appear over the course. Each completed area turns green and pays its bonus once per run.

| Area | Challenge |
|---|---|
| A and B | Hold a scoring slide for 45 m inside each pink ring. |
| C | Slide through four slalom gates in order within 12 seconds of gate one. |
| D | Stay at 35° or more in the purple pad for 1.5 seconds. |
| E | Slide for 80 m along the blue arc. |
| F | Link slides in opposite directions inside the yellow pad, holding each for 0.4 seconds. |

T resets the arena for a timed run. Chain slides and collect bonuses to beat your local best. The map pauses the timer and disables fast travel during a timed run. R restarts the current mode. G loosens stabilization and slows grip recovery while keeping your chosen drift preset.

## Pursuit routes

MANHUNT lasts 70, 80, 90, 100 or 110 seconds from Heat 1 through Heat 5. Watch for an interceptor warning and a new red radar contact up the road. Reserve cars enter from alternating shoulders. Patrols use short catch-up bursts on straights. Boosting with a clear lead sheds capture faster.

MANHUNT defaults to Shuffle. The route picker also offers Prism vault and Reactor. Shuffle selects one of 100 distinct circuits on the Vanta City road graph, excludes the last 40 choices in local storage, and varies start, direction and fields. Restart draws a new circuit. Career invitations and map markers retain their named courses.

Press M to see the remaining route. Gold rings collect tokens, green repairs, white outlines the current gate, and red fields cut speed by 42%, drain up to 15 nitrous, cost 7 plus heat in HP and add 35 capture points. A field triggers once per lap. The final ring shares the launch point and appears in 3D after gate one. Shuffled runs count toward pursuit progression separately from the two named course records.

## Daily trial
Every UTC day uses a different circuit from a shuffled 100-day sequence. The stock Kairo S2 starts at full health with no traffic or rain. R restarts the clock and run. Toggle Leader ghost on the board before starting. No ghost appears until someone finishes.

Times are public per anonymous browser cookie, one best per racer per day. Clearing cookies or switching browsers gives a new ID. The fastest replay is shared. The service checks course order, bounds, sample spacing and time. It is not a server-authoritative simulation.

Build with Node 24 and run node daily-smoke.mjs with the local preview running. It uses in-memory SQLite and an isolated test browser. With GAME_URL set, its browser portion reads the live board without submitting test scores.
