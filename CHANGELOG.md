# 0.1.0 · local preview

- Added the Neon district, procedural garage, chase cameras and arcade driving.
- Added five events, rival pacing, map, records and a local garage economy.
- Added quality and audio controls, backup tools, automated tests and Pages configuration.

## MANHUNT feature preview

- Replaced tile-grid driving with 120 Hz interpolated simcade handling and damped body movement.
- Added a shared spline graph, six streamed districts, rotating radar, destination routing and garage travel.
- Replaced legacy courses with 18 events and added five-level MANHUNT, capture, risk balances, five difficulty settings and persistent statistics.
- Preserved old career resources and archived old times. See ROADMAP.md for limitations.

## Drift and navigation preview
- Added throttle-controlled slides, training arena, assist and setup choices, chain records and live feedback.
- Differentiated six cars, narrowed lanes, added geometry for road paint, projected headlights, two-way traffic and player impacts.
- Fixed premature finishes, position bias across lanes and misleading race directions during slides and at junctions.

## Impact and pursuit preview
- Traffic struck by the player now leaves its lane under impulse, spins on offset hits, loses speed and rejoins traffic with damage. Player panels deform at the struck end or side. Dents are temporary and integrity carries over.
- MANHUNT units accelerate faster and alternate interception with flank coverage. Police hits increase capture. Clean rings restore five integrity and missed rings and hazards raise capture more.
- Added contact-enabled pursuit simulations and a Chrome impact check in crash-smoke.mjs. Impacts use a planar model with visual panel dents. Traffic-to-traffic pileups and structural soft bodies remain outside this version.

## Race traffic preview
- Sprint, Circuit and Elimination rivals now look for passing lanes and brake when blocked. Traffic stays active near opponents even outside the player's view.
- Rivals and traffic exchange impacts. Dents and integrity loss reduce a rival's pace. Rival routes still follow the race spline.

## Power and damage preview
- Starting nitrous requires more than 25% charge. Active boosts can drain the tank. The speed display shows BOOST or LOCKED.
- Increased high-speed engine power and nitrous thrust. Below 35 HP, engine and nitrous output drop and drag increases. Use node boost-smoke.mjs for the browser check.

## Road to Redline
- Added six chapters across all eighteen events, ten rival invitations, repeatable upgraded rematches, day and night events, a championship and a separate garage economy.
- Increased rival pace, acceleration and passing response. Added finite nitrous bursts. Kept traffic contact and damage.
- Added one-time ring bonuses, A/B labels and persistent completion text until arena reset.

## Pursuit rotation
- Draw remaining gates together with pooled meshes, colored map markers and a fitted course overview.
- Detect car contact with red barriers at simulation frequency. Add speed, charge, health and capture penalties with a warning and impact cue.
- Add 100 route layouts and recent-route exclusion. Keep both original courses available.

## City detail and daily challenge
- Added six district landmarks, balconies, rooftop installations, animated displays, shop fronts, parking areas, street furniture, road wear and rain-dependent reflections.
- Added a daily stock-car trial, anonymous global standings, personal bests, and the fastest replay as an optional non-contact ghost.

## Pursuit pressure
- Nearby police contribute 10% more pressure. Red fields add 35 percentage points of capture and immediately trigger capture at 65% or higher if the car survives.

## Vanta City street and vehicle rebuild

All six districts now have authored streets. Observatory switchbacks, expressway ramps, parallel freight roads, a ferry peninsula, downtown cross-streets and two spillway galleries give races different corner sequences. The atlas, GPS, traffic and event guides share the junction network. Pulse, Glass Halo, Ironworks, Night Ferry and Spillway use the new links. The daily trial and 100-route pursuit rotation use the rebuilt city.

All six playable cars have recessed wheel wells. Hard directional hits can shed front and rear bumpers, break a headlamp and bend individual suspension corners. Lost lamps stop projecting light on their side. Suspension damage affects steering and drag. Full garage repairs restore the components. Career and arcade saves retain vehicle ownership and chapter progress. Pre-rebuild event records are archived in the save and new streets have separate standings and ghosts.

## Pursuit pressure and night lighting

Police match speed at rear contact and move alongside the player when a lane opens. Paired interceptors advance in alternating waves. BOXED IN increases capture pressure for each second that units hold both sides, up to three seconds. Breaking the formation clears that extra pressure. The ring requirement scales from eight on Rookie Patrol to eighteen on Nightmare Blackout with Surge. Red barriers still add 35 points on impact.

The city uses a procedurally generated half-float HDR sky, tiled asphalt normal and roughness maps, block-level ambient occlusion, soft vehicle contact shadows, thin foliage scattering and airborne particles. Medium and High enable filtered shadow maps, a local planar road reflection and depth-limited volumetric headlights on devices with floating-point render targets. High increases reflection resolution and light samples. Low retains the garage mirror and uses environment lighting on roads.

## Fork guidance and cherry blossoms

Cyan chevron ribbons mark unused exits on races, daily trials, pursuits and active GPS routes. Follow the floating arrow through the gap. These guides have no collision or damage effect. Red pursuit fields still apply their usual penalty.

Flowering cherry trees, green canopies and shrubs line the city streets, with the largest concentrations downtown and along the waterfront. Reduced motion freezes drifting petals and the scrolling chevrons.

## Curb cuts, engine audio and traffic

The new sidewalks rise 17 cm above the road. Each wheel follows the raised surface independently, and the body settles without moving the chase camera. Drivers can mount the curb without hitting the old invisible wall. The outside of the sidewalk remains the city boundary.

Sprints, circuits, eliminations and timed trials add five seconds when the car's center crosses the curb or a shallow tire clip continues for nine metres. A quarter second back on the road rearms the rule. The clock, results, personal bests and daily ghost include the penalty. Rivals can finish during the added time. Free roam, drift events, practice and pursuits are exempt.

Free roam has roughly one fifth fewer civilian cars. Races retain their existing density. Traffic follows curved paths through intersections, adjusts speed in queues and reacts to a close cutoff with a short horn and headlight flash. Reduced motion disables flashes. The volume setting controls the new engine, road, boost, shift, curb and horn sounds. Each of the six cars has a separate sound profile.

## Wall impact performance

Broken headlights now keep their light slots and drop to zero output, including in the volumetric pass. This avoids compiling new city lighting shaders at the first impact. Repairs restore each lamp independently.

## Patrol breakaways and civilian traffic

- Patrols take time to react to acceleration, brake for bends and have individual speed limits that rise with heat and difficulty. They leave more space between surges.
- The closest patrol adds pressure inside 15 m, peaking within 5 m at about 2.8 extra capture points per second on Street. This bonus applies once per pack. A lead over 18 m at speed starts to drain pressure faster, up to 2.2 extra points per second at 32 m and 126 km/h. Green and repair rings clear two extra points per heat level above one.
- Added separate sedan, hatchback, estate, SUV and delivery van bodies for city traffic, with inset moving wheels, detailed glazing and trim, working lights and breakaway bumpers. Nearby vehicles use detailed rims and distant ones use simpler tires.

## Free repairs

- Cars return to full health with all parts restored after every event and on return to the main menu, career hub or garage. Existing saves get the same repair for free.
- Removed repair fees and emergency towing. Damage still affects handling and speed during a run, including after pausing or resetting to a checkpoint.
- Free roam retains collision response without losing HP or components. Events still damage parts and suspension. Body panels keep their shape after impact. Tires sit closer to the fender lip with steering clearance.

## Arena, traffic and MANHUNT

- Open the drift arena map with M. Six lettered activities have matching floating signs, a square radar, optional guidance and individual start positions. Press T to run a timed 60-second challenge with a local record.
- Increased drift angles across presets. G switches stability assist while driving. Backspace pauses or goes back without leaving fullscreen. The bright pink Main menu button stays visible on every game page.
- Strengthened road contrast and navigation markings on city maps. Traffic signals release one approach at a time with amber and clearance phases. Racers look for space to pass stopped queues.
- MANHUNT runs now last 70–110 seconds with higher ring quotas. Patrols can briefly accelerate on straightaways. Roadside units join the chase from alternating sides with a warning. A clear lead under boost reduces capture faster.
