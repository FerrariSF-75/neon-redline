import { ArenaMap, ArenaHud } from "./ArenaMap";
import { activities } from "./arena";
import {
	daily,
	leaderboard,
	makeGhost,
	recordDaily,
	startDaily,
	finishDaily,
	clockTime,
} from "./daily";
import { dailyCourse } from "./dailyCourse";
import { nextRoute, loops } from "./pursuit";
import { CareerHub } from "./CareerHub";
import { prepare, settle, stages, type Stage } from "./career";
import { campaign, switchProfile, toggleStability } from "./save";
import { traffic } from "./traffic";
import { trails } from "./trails";
import { motor } from "./motor";
import { practice, boundary, telemetry, tires } from "./practice";
import { assists, setups, tuning } from "./drift";
import { debris } from "./debris";
import { undamaged } from "./damage";
import { effects } from "./effects";
import { atlas } from "./map";
import { AtlasChart } from "./AtlasChart";
import { landmarkSites } from "./cityLayout";
import { nitrousThreshold, criticalHP } from "./drive";
import { modes, multipliers, heatNames, pursuitDuration, end } from "./race";
import { roadEnvelope, wheelHeights } from "./curbs";
import { nodes, height, district, districts, route } from "./roads";
import { createRoot } from "react-dom/client";
import { create } from "zustand";
import "@fontsource/orbitron/latin-900.css";
import "@fontsource/barlow-condensed/latin-700.css";
import "./style.css";
import "./lab.css";
import { course } from "./course";
import { begin, events, update, type Race } from "./race";
import {
	backup,
	equip,
	restore,
	erase,
	save,
	persist,
	reward,
	cars,
	colors,
} from "./save";
import { world } from "./world";
import { drive, spawn, step, interpolate } from "./drive";
import * as T from "three";
if (!document.createElement("canvas").getContext("webgl2")) {
	document.querySelector("#root")!.textContent =
		"WebGL 2 required. Enable hardware acceleration and reload.";
	throw Error("WebGL2 unavailable");
}
const { choose, stream, render, renderer, scene, camera, city, bay } = world();
const useUI = create(() => ({ page: "home" }));
const go = (page: string) => {
	// Damage belongs to the current run. Pause, map and photo preserve it.
	if (["result", "home", "career", "garage"].includes(page)) {
		Object.assign(p, undamaged(), { hp: 100, hit: 0 });
		prev = { ...p };
		fragments.clear();
	}
	if (useUI.getState().page === "drive") persist();
	useUI.setState({ page });
};
let p = spawn(),
	k: Record<string, boolean> = {},
	view = 0,
	acc = 0,
	last = performance.now();
let prev = spawn(),
	heading = 0,
	fov = 60;
const daylight = new T.Color("#96accc");

const track = course(city);
const flow = traffic(city, (pan, seed) => engine?.honk(pan, seed));
const ghost = makeGhost(city);
function board(page = 0) {
	race = null;
	training = false;
	go("Daily trial");
	leaderboard(page).then(() => {
		if (useUI.getState().page === "Daily trial") go("Daily trial");
	});
}
function restart() {
	start(training ? -2 : race?.daily ? -3 : race?.id);
}

const shared = new T.Group();
scene.add(shared);
const trail = trails(shared);
const fx = effects(shared);
const fragments = debris(shared);
let renderedParts = 0;
let curbHeight = 0,
	curbPitch = 0,
	curbRoll = 0;
let lab: ReturnType<typeof practice> | undefined,
	training = false,
	preview = 0,
	squeal: ReturnType<typeof tires> | undefined;
function garageMenu() {
	selected = save.car;
	preview = save.handling[selected];
	go("garage");
}

window.addEventListener("pagehide", persist);

let mission: Stage | undefined;
function hub() {
	race = null;
	mission = undefined;
	training = false;
	persist();
	go("career");
}
function changeMode(active: boolean) {
	switchProfile(active);
	selected = save.car;
	heat = 1;
	hard = false;
	garage = active ? 4 : 24;
	if (active) hub();
	else {
		mission = undefined;
		race = null;
		go("home");
	}
}
function launch(stage: Stage) {
	mission = stage;
	start(stage.id);
}
let race: Race | null = null,
	result = "",
	selected = save.car,
	angle = 0;
let engine: ReturnType<typeof motor> | undefined;
let gear = 1;
let heat = 1,
	arena = 16,
	shuffle = true,
	hard = false,
	fromHome = false;
let lastSave = 0;
let garage = 24;
let rain = false;
function visit() {
	return Math.hypot(p.x - nodes[garage][0], p.z - nodes[garage][1]) < 22;
}
function cue(frequency: number, duration = 0.21) {
	if (!engine || !save.volume) return;
	const ctx = engine.context,
		osc = ctx.createOscillator(),
		amp = ctx.createGain();
	osc.type = "sine";
	osc.frequency.value = frequency;
	osc.frequency.exponentialRampToValueAtTime(
		frequency * 0.38,
		ctx.currentTime + duration,
	);
	amp.gain.value = save.volume * 0.0013;
	amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
	osc.connect(amp).connect(ctx.destination);
	osc.start();
	osc.stop(ctx.currentTime + duration);
}
function finish() {
	if (!race) return;
	if (race.daily) {
		const current = race;
		result = race.won ? "Submitting time…" : "Time expired";
		go("result");
		if (race.won)
			finishDaily(p, race).then(() => {
				if (current === race && useUI.getState().page === "result") {
					result = daily.status;
					go("result");
				}
			});
		return;
	}
	const report = campaign && mission ? settle(save, mission, race) : "";
	cue(race.won ? 880 : 180, 0.6);
	const bonus = campaign && mission?.night && race.won ? 400 : 0;
	if (bonus) {
		save.credits += bonus;
		save.earned += bonus;
	}
	result =
		reward(race) +
		(bonus ? " · Night +400 CR" : "") +
		(report ? " · " + report : "");
	go("result");
}
function abandon() {
	if (race?.hunt && !race.done) {
		end(race, "Abandoned");
		finish();
	} else if (campaign) hub();
	else go("home");
}

function startAttack() {
	reset(true);
	go("drive");
}
function stageArea(i: number) {
	if (!lab || lab.arena.remaining) return;
	const [x, z, yaw] = activities[i].start;
	const { points, best } = p;
	p = Object.assign(spawn(x, z), { a: yaw, points, best });
	prev = { ...p };
	heading = yaw;
	acc = 0;
	trail.clear();
	lab.arena.stage(i);
	go("drive");
}
function reset(timed = false) {
	curbHeight = curbPitch = curbRoll = 0;
	fragments.clear();
	trail.clear();
	flow.reset();
	const [x, z] = race ? race.path[race.next - 1] : nodes[garage];
	const next = race ? race.path[race.next] : route([garage, garage - 4])[1];
	const n = p.n,
		damage = {
			parts: p.parts,
			hp: p.hp,
			frontDent: p.frontDent,
			rearDent: p.rearDent,
			leftDent: p.leftDent,
			rightDent: p.rightDent,
		};
	p = training ? spawn(0, 105) : spawn(x, z);
	if (race) p.n = n;
	if (!training) Object.assign(p, damage);
	renderedParts = p.parts;
	if (training) {
		lab?.reset(timed);
		p.hp = 100;
	} else if (next) p.a = Math.atan2(next[0] - x, z - next[1]);
	if (!race && !training) {
		p.x += 2.3 * Math.cos(p.a);
		p.z += 2.3 * Math.sin(p.a);
	}
	prev = { ...p };
	acc = 0;
	heading = p.a;
	fov = 60;
}
function start(id = -1) {
	if (id === -3 && (!daily.board || Date.now() >= daily.board.expires)) {
		board();
		return;
	}
	training = id === -2;
	if (training) lab ??= practice(scene);
	if (!engine) {
		const ctx = new AudioContext();
		squeal = tires(ctx);
		engine = motor(ctx);
	}
	if (engine.context.state === "suspended") void engine.context.resume();
	heat = Math.min(heat, save.heat + 1);
	const story = campaign && mission && id >= 0 ? mission : undefined;
	race =
		id === -3
			? startDaily()
			: id < 0
				? null
				: begin(
						id,
						story ? (story.chapter < 3 ? 0.8 : 1) : save.difficulty,
						story
							? Math.min(5, (id === 17 ? 2 : 1) + Math.floor(save.wanted / 2))
							: heat,
						hard,
						Math.random,
						id >= 16 && !story && shuffle ? nextRoute() : undefined,
					);
	if (race && story) prepare(race, story, save);
	p = spawn();
	fromHome = false;
	reset();
	go("drive");
}
const alias: Record<string, string> = {
	ArrowUp: "KeyW",
	ArrowDown: "KeyS",
	ArrowLeft: "KeyA",
	ArrowRight: "KeyD",
	ShiftRight: "ShiftLeft",
};
function near() {
	return events.findIndex(
		(e) =>
			e.rep <= save.rep &&
			Math.hypot(p.x - e.path[0][0], p.z - e.path[0][1]) < 20,
	);
}

window.onkeydown = (e) => {
	if (e.code === "Space" && useUI.getState().page === "drive")
		e.preventDefault();
	if (e.code === "Backspace") {
		if (
			e.target instanceof HTMLInputElement ||
			e.target instanceof HTMLTextAreaElement
		)
			return;
		e.preventDefault();
	}
	const key = e.code === "Backspace" ? "Escape" : e.code;
	k[alias[e.code] || e.code] = true;
	if (e.repeat) return;
	const { page } = useUI.getState();
	if (training && (page === "drive" || page === "score") && key === "Escape") {
		training = false;
		go("garage");
		return;
	}
	if (
		key === "Escape" &&
		campaign &&
		!["drive", "pause", "map", "photo"].includes(page)
	) {
		if (page === "career") changeMode(false);
		else hub();
		return;
	}
	if (key === "Escape" && page !== "map" && page !== "photo")
		go(page === "drive" ? "pause" : page === "pause" ? "drive" : "home");
	if (page === "map") {
		if (key !== "KeyM" && key !== "Escape") return;
		go(fromHome && !training ? "home" : "drive");
		return;
	}
	if (page === "photo") {
		go("drive");
		return;
	}
	if (page === "score" && key === "KeyT") startAttack();
	if (page !== "drive") return;
	if (key === "KeyF" && !race && !training) {
		if (visit()) {
			garageMenu();
		} else if (near() >= 16) {
			shuffle = false;
			arena = near();
			go("MANHUNT");
		} else if (near() >= 0) start(near());
	}
	if (key === "KeyM") {
		go("map");
	}
	if (training && key === "KeyT") startAttack();
	if (key === "KeyG") {
		toggleStability();
		useUI.setState({ page });
	}
	if (key === "KeyP") go("photo");
	if (key === "KeyR") {
		if (race?.daily) restart();
		else {
			reset(!!lab?.arena.remaining && training);
			if (training) useUI.setState({ page });
		}
	}
	if (key === "KeyC") view = (view + 1) % 3;
};
window.onkeyup = (e) => {
	k[alias[e.code] || e.code] = false;
};
window.onblur = () => {
	k = {};
	if (useUI.getState().page === "drive") go("pause");
};
function resize() {
	renderer.setPixelRatio(
		Math.min(devicePixelRatio, [0.65, 1, 1.6][save.quality]),
	);
	renderer.setSize(innerWidth, innerHeight);
}
window.onresize = resize;
resize();
let count = 0,
	stamp = 0,
	stats = false;
function frame(now: number) {
	count++;
	const dt = Math.min(0.1, (now - last) / 1000);
	last = now;
	const { page } = useUI.getState(),
		menu = !["drive", "pause", "photo", "map", "result"].includes(page);
	const day = !!(campaign && mission && !mission.night && !menu && !training);
	bay.visible = menu;
	city.visible = !menu && !training;
	shared.visible = !menu;
	if (lab) lab.group.visible = training && !menu;
	const w = innerWidth,
		h = innerHeight;
	camera.setViewOffset(w, h, menu && w > 700 ? -w * 0.14 : 0, 0, w, h);

	const id =
		race?.daily && !menu
			? 0
			: page === "garage" || (training && !menu)
				? selected
				: save.car;
	const active = choose(id);
	const { g } = active;
	active.paint.color.set(colors[save.paint[id]]);
	g.scale.set(
		[1, 0.98, 1.09, 1, 1.07, 1.04][id],
		[1, 0.95, 1.02, 1.1, 0.89, 0.84][id],
		[1, 1.04, 1.1, 1.15, 1.05, 0.97][id],
	);
	if (engine) {
		const intensity = Math.min(1, Math.abs(p.angle) / 40) * p.blend;
		squeal?.(
			page === "drive" ? (intensity * save.volume) / 100 : 0,
			Math.abs(p.v),
		);
		gear = engine.tick(
			p,
			id,
			page === "drive" ? save.volume / 100 : 0,
			!training && rain,
		);
	}

	if (menu) {
		(scene.fog as T.FogExp2).color.set("#412355");
		active.fit(0);
		active.body.rotation.set(0, 0, 0);
		active.body.position.y = 0;
		g.rotation.x = 0;
		g.position.set(0, 0, 0);
		g.rotation.y = page === "garage" ? angle : 0;
		camera.fov = 38;
		camera.position
			.set(
				-5.5 + Math.sin(now * 0.00031) * (save.reduced ? 0 : 0.45),
				1.72,
				5.6,
			)
			.multiplyScalar(Math.max(1, (1.8 * h) / w));
		camera.lookAt(0, 0.78, 0);
	} else {
		if (page === "drive") {
			const pad = navigator.getGamepads?.()[0];
			const input = pad
				? {
						...k,
						KeyW: pad.buttons[7]?.pressed || k.KeyW,
						KeyS: pad.buttons[6]?.pressed || k.KeyS,
						axis: Math.abs(pad.axes[0]) > 0.13 ? pad.axes[0] : 0,
						KeyA: pad.axes[0] < -0.23 || k.KeyA,
						KeyD: pad.axes[0] > 0.23 || k.KeyD,
						Space: pad.buttons[0]?.pressed || k.Space,
						ShiftLeft: pad.buttons[1]?.pressed,
					}
				: k;
			acc += dt;
			while (acc >= step) {
				acc -= step;
				Object.assign(prev, p);
				if (!race || race.time >= 0)
					drive(
						p,
						input,
						race?.daily ? 0 : id * 1.05 + save.engine[id] * 2,
						[1, 1.13, 0.86, 0.95, 1.06, 0.94][id],
						training ? boundary : roadEnvelope,
						id,
						!race ? 0 : race.daily ? 1 : save.difficulty,
						!training && !race?.daily && rain,
						!!save.assist,
						!!race?.hunt,
						save.driftMode,
						race?.daily ? 0 : training ? preview : save.handling[id],
					);
				if (!training && !race?.daily)
					flow.tick(p, race, race ? save.difficulty : 0);
				if (p.phase === "Sustained" && prev.phase !== "Sustained")
					cue(620, 0.16);
				trail.tick(p, step, training);
				if (p.hit && !prev.hit) cue(95, 0.28);
				if (training && lab) {
					if (lab.tick(p, step)) {
						cue(920);
						useUI.setState({ page });
					}
					if (lab.arena.result !== null) {
						save.arenaBest = Math.max(save.arenaBest, lab.arena.result);
						go("score");
						break;
					}
				} else if (!race?.daily) {
					save.meters[id] += Math.abs(p.v) * step;
					save.chain = Math.max(save.chain, p.best);
				}
				if (race) {
					const oldHits = race.fieldHits,
						oldTokens = race.tokens,
						previousGate = race.next;
					update(race, p, step, (absent) =>
						flow.tick(absent, race, save.difficulty),
					);
					if (race.daily) recordDaily(p, race);
					if (race.fieldHits > oldHits) {
						cue(126, 0.54);
						cue(64, 0.46);
					} else if (race.tokens > oldTokens) cue(1020);
					else if (previousGate !== race.next && race.hunt) cue(160);

					if (campaign && !race.hunt && !race.done && p.hp <= 0)
						end(race, "Disabled");
					if (race.done) {
						finish();
						break;
					}
				}
			}
		}
		const pose = interpolate(prev, p, acc / step);
		const { x, z, a, v } = pose;
		if (!training) stream(x, z, save.quality, save.reduced ? 0 : now);
		fx(pose, race, now, !training && rain, !!save.reduced);
		telemetry(pose, training);
		const y = training ? 0 : height(x, z),
			slope = training
				? 0
				: (height(x + Math.sin(a) * 2, z - Math.cos(a) * 2) -
						height(x - Math.sin(a) * 2, z + Math.cos(a) * 2)) /
					4;
		const levels = training ? [0, 0, 0, 0] : wheelHeights(x, z, a);
		const [lf, lr, rf, rr] = levels;
		if (page === "drive") engine?.curb(Math.max(...levels) > 0.09, Math.abs(v));
		const rebound = page === "drive" ? 1 - Math.exp(-dt * 24) : 0;
		curbHeight += ((lf + lr + rf + rr) * 0.25 - curbHeight) * rebound;
		curbPitch += ((lf + rf - lr - rr) / 5.84 - curbPitch) * rebound;
		curbRoll += ((rf + rr - lf - lr) / 3.6 - curbRoll) * rebound;
		g.position.set(x, y + 0.015 + curbHeight, z);
		g.rotation.order = "YXZ";
		g.rotation.x = slope;
		g.rotation.y = -a;
		active.body.rotation.set(pose.pitch + curbPitch, 0, pose.roll + curbRoll);
		active.body.position.y = -pose.compression;
		active.glow.color.set(p.boost ? 0x00e5ff : p.v < 0 ? 0xffffff : 0xff0033);
		active.fit(
			p.parts,
			-pose.steer * 0.45 + pose.slip * 0.88,
			pose.travel,
			levels.map((l) => (l - curbHeight) / g.scale.y),
		);
		if (page === "drive") {
			for (const [bit, panel] of active.attachments)
				if (p.parts & ~renderedParts & bit) fragments.shed(panel, pose);
			fragments.tick(dt);
		}
		renderedParts = p.parts;
		active.glow.intensity =
			(k.KeyS || p.boost ? 12 : 3) * (p.hp < 40 ? 0.28 : 1);
		heading += (a - pose.slip * 0.86 - heading) * (1 - Math.exp(-dt * 10));
		const dir = view === 2 ? a : heading;
		const behind =
			[8.4, 5.5, -1.16][view] + (view === 2 ? 0 : pose.blend * 0.8);
		camera.position.set(
			x - Math.sin(dir) * behind,
			y - slope * behind + [3.15, 2.12, 1.29][view],
			z + Math.cos(dir) * behind,
		);
		camera.lookAt(
			x + Math.sin(dir) * 13,
			y + 0.72 + slope * 13,
			z - Math.cos(dir) * 13,
		);
		fov +=
			(59 + (save.reduced ? 0 : Math.abs(v) * 0.17 + (p.boost ? 6 : 0)) - fov) *
			(1 - Math.exp(-dt * 6));
		camera.fov = fov;
		if (page === "photo") {
			camera.position.set(
				p.x + 6 * Math.sin(angle),
				y + 2,
				p.z + 6 * Math.cos(angle),
			);
			camera.lookAt(p.x, y + 0.8, p.z);
		}
		const region = district(x, z);
		if (page === "drive" && now - lastSave > 4500) {
			persist();
			lastSave = now;
		}

		if (!training) garage = region * 5 + 4;
		if (
			page === "drive" &&
			!training &&
			!race?.daily &&
			!save.visited[region]
		) {
			save.visited[region] = 1;
			save.credits += 300;
			save.earned += 300;
			persist();
		}
		rain = race?.daily
			? false
			: campaign
				? !!mission?.night && mission.chapter >= 3
				: Math.sin(now / 32000) < -0.42;
		const fog = scene.fog as T.FogExp2;
		fog.density = rain ? 0.006 : 0.004;
		fog.color.set(
			race?.heat === 5 && race.hunt
				? "#551328"
				: ["#30294d", "#203462", "#512d29", "#14455a", "#392345", "#421932"][
						region
					],
		);
		if (race?.daily) fog.color.lerp(daylight, 0.16);
		else if (campaign && mission)
			fog.color.lerp(daylight, mission.night ? 0 : 0.92);
		else if (!race?.hunt && region !== 5)
			fog.color.lerp(daylight, 0.46 * Math.max(0, -Math.cos(now / 70000)));
		scene.background = fog.color;
		if (!training) {
			track(race, pose, now);
			flow.render(pose, race, !!save.reduced);
			ghost(race);
		}
		const perf = document.getElementById("perf");
		if (perf && now - stamp > 600) {
			perf.textContent =
				Math.round((count * 1000) / (now - stamp)) +
				" FPS · " +
				renderer.info.render.calls +
				" calls · " +
				renderer.domElement.width +
				" × " +
				renderer.domElement.height;
			count = 0;
			stamp = now;
		}
		const hint = document.getElementById("hint");
		if (hint && !race && !training)
			hint.textContent = visit()
				? "F · Garage"
				: near() >= 0
					? "F · Start " + events[near()].name
					: "WASD Drive　 Space Drift　 Shift Boost　 C Camera　 M Map　 P Photo　 R Reset　 ⌫ Pause";
		if (hint && !race && !training && atlas.destination >= 0) {
			const [tx, tz] = nodes[atlas.destination],
				distance = Math.hypot(tx - p.x, tz - p.z);
			if (distance < 20) atlas.destination = -1;
			else
				hint.textContent =
					"Navigation · " +
					Math.round(distance) +
					" m direct　 /　 Follow yellow line";
		}
		if (training && page === "drive")
			lab?.draw(pose, save.driftMode, preview, camera, save.reduced ? 0 : now);
		const hud = document.getElementById("speed");
		if (hud)
			hud.textContent =
				Math.round(Math.abs(p.v) * 3.6) +
				" KM/H   " +
				(gear ? "D" + gear : "R") +
				"\nN₂O " +
				Math.round(p.n) +
				(p.boost ? "% BOOST" : p.n <= nitrousThreshold ? "% LOCKED" : "%") +
				"  ·  HP " +
				Math.round(p.hp) +
				(p.hp < criticalHP ? " · CRITICAL ↓" : "");
	}
	camera.updateProjectionMatrix();
	render(save.quality, day, !training && rain, dt);
	requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.onpointermove = (e) => {
	if (e.buttons && ["photo", "garage"].includes(useUI.getState().page))
		angle += e.movementX * 0.01;
};
function App() {
	const { page } = useUI();
	const redraw = () => {
		persist();
		resize();
		go(page);
	};
	const button = (name: string, action: () => void, disabled = false) => (
		<button type="button" key={name} onClick={action} disabled={disabled}>
			{name}
		</button>
	);
	const paintCount =
		save.stage === stages.length || save.heat >= 5 ? 8 : save.wins > 0 ? 7 : 6;
	const back = button("Back", () => (campaign ? hub() : go("home")));
	const difficulty = button(
		"Difficulty · " + modes[multipliers.indexOf(save.difficulty)],
		() => {
			save.difficulty =
				multipliers[(multipliers.indexOf(save.difficulty) + 1) % 5];
			redraw();
		},
	);
	const driftButton = button(
		"Drift assist · " + assists[save.driftMode],
		() => {
			save.driftMode = (save.driftMode + 1) % 3;
			redraw();
		},
	);
	if (page === "map" && training && lab)
		return (
			<ArenaMap
				arena={lab.arena}
				p={p}
				close={() => go("drive")}
				stage={stageArea}
				attack={startAttack}
				best={save.arenaBest}
			/>
		);
	const explored = save.visited.filter(Boolean).length;
	const record = (i: number) =>
		save.best[i]
			? save.best[i].toFixed(i >= 16 || events[i].kind === "Drift" ? 0 : 1) +
				(i >= 16 ? " rings" : events[i].kind === "Drift" ? " pts" : " s")
			: "—";
	if (page === "map") {
		const i = race?.id ?? atlas.selected,
			e = race || events[i],
			g = i - events.length;
		const region = e ? district(...e.path[0]) : g;
		const length = e
			? e.line.reduce(
					(n, p, j, a) =>
						j ? n + Math.hypot(p[0] - a[j - 1][0], p[1] - a[j - 1][1]) : 0,
					0,
				)
			: 0;
		const renderSelection = () => go("map");
		return (
			<div className="atlas">
				<div className="atlas-top">
					<div className="atlas-title">
						<i aria-hidden="true">{"//"}</i>
						<h1>Vanta City</h1>
						<span>World map</span>
					</div>
					{button("Close map", () => go(fromHome ? "home" : "drive"))}
				</div>
				<AtlasChart race={race} onSelect={renderSelection} />
				<section className="atlas-panel">
					<div className="atlas-discovery">
						{explored} / {districts.length} districts visited
					</div>
					{!race && (
						<label className="atlas-select">
							Destination
							<select
								aria-label="Destination"
								value={i}
								onChange={(ev) => {
									atlas.selected = Number(ev.currentTarget.value);
									renderSelection();
								}}
							>
								<optgroup label="Events">
									{events.map((event, k) => (
										<option key={event.name} value={k}>
											{event.name}
										</option>
									))}
								</optgroup>
								<optgroup label="Garages">
									{districts.map((name, k) => (
										<option key={name} value={events.length + k}>
											{name} garage
										</option>
									))}
								</optgroup>
							</select>
						</label>
					)}
					<div className="atlas-detail">
						<div className="atlas-district">{districts[region]}</div>
						<h2>{e?.name || "Garage"}</h2>
						<div className="atlas-type">
							{race?.hunt
								? "Active pursuit"
								: e?.kind || (save.visited[g] ? "Discovered" : "Undiscovered")}
						</div>
						<dl>
							{e && (
								<>
									<dt>Route</dt>
									<dd>{(length / 1000).toFixed(2)} km</dd>
								</>
							)}
							{e && !race?.hunt && (
								<>
									<dt>Rating</dt>
									<dd>{e.rating} / 5</dd>
								</>
							)}
							{e && !race && (
								<>
									<dt>Personal best</dt>
									<dd>{record(i)}</dd>
								</>
							)}
							{race?.hunt && (
								<>
									<dt>Next gate</dt>
									<dd>
										{race.next} / {race.path.length - 1}
									</dd>
								</>
							)}
							{!e && (
								<>
									<dt>Landmark</dt>
									<dd>{landmarkSites[g].name}</dd>
								</>
							)}
						</dl>
					</div>
					{!race && (
						<div className="atlas-actions">
							{e
								? button(
										e.kind === "Manhunt" ? "Configure hunt" : "Start event",
										() => {
											if (e.kind === "Manhunt") {
												shuffle = false;
												arena = i;
												go("MANHUNT");
											} else start(i);
										},
									)
								: button(
										save.visited[g] ? "Fast travel" : "Discover first",
										() => {
											garage = g * 5 + 4;
											start();
										},
										!save.visited[g],
									)}
							{button("Navigate", () => {
								atlas.destination = e ? e.ids[0] : g * 5 + 4;
								atlas.last = -1000;
								if (fromHome) start();
								else go("drive");
							})}
						</div>
					)}
					<div className="atlas-key">
						{race?.hunt ? (
							<>
								<span>
									<i className="gate-collect" />
									Collect
								</span>
								<span>
									<i className="gate-repair" />
									Repair
								</span>
								<span>
									<i className="gate-barrier" />
									Barrier
								</span>
								<span>
									<i className="gate-next" />
									Next gate
								</span>
							</>
						) : (
							<>
								<span>
									<i className="event" />
									Event
								</span>
								<span>
									<i className="manhunt" />
									Manhunt
								</span>
								<span>
									<i className="garage" />
									Garage
								</span>
								<span>
									<i className="driver" />
									You
								</span>
							</>
						)}
					</div>
				</section>
			</div>
		);
	}
	if (page === "photo") return null;
	if (page === "drive")
		return (
			<>
				<aside>Vanta City　 /　 Neon district</aside>
				<footer id="hint" />
				<div id="info" />
				{race && !race.hunt && (
					<div id="curbWarning" hidden>
						CURB CUT　+5 SECONDS
					</div>
				)}
				{race?.hunt && (
					<>
						<div id="hunt" className={save.reduced ? "" : "pulse"} />
						<div id="fieldWarning" hidden />
					</>
				)}
				{stats && <div id="perf" />}
				{training && lab ? (
					<ArenaHud arena={lab.arena} open={() => go("map")} />
				) : (
					<canvas id="map" width="320" height="320" className={page} />
				)}
				<strong id="speed" />
				<button
					type="button"
					className="stability"
					aria-pressed={!!save.assist}
					onClick={() => {
						toggleStability();
						useUI.setState({ page });
					}}
				>
					<kbd>G</kbd> Stability {save.assist ? "on" : "off"}
				</button>
				<div id="slide" hidden>
					<div />
					<i />
					<small />
				</div>
			</>
		);
	const scores = daily.board;
	const owned = save.owned.includes(selected),
		price = selected * 1200,
		rep = selected * 50,
		level = save.engine[selected];
	return (
		<main
			className={
				page === "career" || page === "phone" || page === "Daily trial"
					? "story"
					: page === "MANHUNT"
						? "security"
						: page === "garage"
							? "workshop"
							: ""
			}
		>
			<header>
				<b>{"///"}</b>　 VANTA CITY　{" "}
				<span> /　 {campaign ? "CAREER" : "NIGHT SESSION"}</span>
			</header>
			<div id="wallet">
				LV {1 + Math.floor(save.rep / 100)}　　 {save.rep} REP　　{" "}
				<b>{save.credits} CR</b>
			</div>
			<section key={page}>
				{page === "career" || page === "phone" ? (
					<CareerHub
						phone={page === "phone"}
						launch={launch}
						open={go}
						garage={garageMenu}
						refresh={redraw}
					/>
				) : page === "home" ? (
					<>
						<h1>
							NEON
							<br />
							<em>REDLINE</em>
						</h1>
						{button("Career · Road to Redline", () => changeMode(true))}
						{button("Daily trial", () => board())}
						{button("Free roam", () => start())}
						{button("MANHUNT", () => {
							shuffle = true;
							go("MANHUNT");
						})}
						{button("Quick race", () => start(0))}
						{button("World map", () => {
							race = null;
							fromHome = true;
							p = spawn(...nodes[garage]);
							prev = { ...p };
							go("map");
						})}
						{button("Garage", () => {
							garageMenu();
						})}
						{button("Settings", () => go("settings"))}
						{button("Statistics", () => go("statistics"))}
					</>
				) : (
					<h2>{page === "result" ? race?.outcome : page}</h2>
				)}
				{page === "Daily trial" && (
					<div className="careerHub">
						<small>Global leaderboard · 00:00 UTC reset</small>
						<p>{daily.status}</p>
						{scores && (
							<>
								<h3>
									{dailyCourse(scores.index).name} · #{scores.index + 1}
								</h3>
								<p>
									Stock S2 · Dry · No traffic
									<br />
									Your best　{scores.pb ? clockTime(scores.pb) : "—"}
								</p>
								{button("Start timed run", () => start(-3), !!daily.status)}
								{button(
									"Leader ghost · " + (daily.ghost ? "On" : "Off"),
									() => {
										daily.ghost = !daily.ghost;
										redraw();
									},
								)}
								<p>
									Finishes post your time and anonymous driver ID. The fastest
									replay is shared.
								</p>
								<div className="scores">
									{!scores.rows.length && <p>First place is open</p>}
									{scores.rows.map((row, j) => (
										<p
											key={row.racer}
											style={{
												color: row.racer === scores.me ? "#00e5ff" : "white",
											}}
										>
											{scores.page * 50 + j + 1}　
											{row.racer === scores.me ? "YOU" : row.racer}
											<b style={{ float: "right" }}>{clockTime(row.ms)}</b>
										</p>
									))}
								</div>
								<div className="hubActions">
									{scores.page > 0 &&
										button("Previous", () => board(scores.page - 1))}
									{scores.more &&
										button("More times", () => board(scores.page + 1))}
								</div>
							</>
						)}
						<div className="hubActions">
							{button("Refresh", () => board())}
							{back}
						</div>
					</div>
				)}
				{page === "MANHUNT" && (
					<>
						<p>Vanta Security　 /　 Best heat {save.heat}</p>
						{button("Start pursuit", () => start(arena))}
						{button(
							"0" + heat + " · " + heatNames[heat - 1],
							() => {
								heat = (heat % Math.min(5, save.heat + 1)) + 1;
								redraw();
							},
							!save.heat,
						)}
						{button(
							shuffle
								? "Shuffle · " + loops.length + " routes"
								: events[arena].name,
							() => {
								if (shuffle) {
									shuffle = false;
									arena = 16;
								} else if (arena === 16) arena = 17;
								else shuffle = true;
								redraw();
							},
						)}
						{difficulty}
						{button(
							cars[save.car],
							() => {
								equip(
									save.owned[
										(save.owned.indexOf(save.car) + 1) % save.owned.length
									],
								);
								redraw();
							},
							save.owned.length < 2,
						)}
						{button(hard ? "Surge ×1.4" : "Standard pressure", () => {
							hard = !hard;
							redraw();
						})}
						<p>
							Survive {pursuitDuration(heat)} s · Collect rings
							<br />
							Boxed in raises capture · Red adds 35%
							<br />M · All checkpoints
						</p>
						{back}
					</>
				)}
				{page === "score" && (
					<>
						<p>60 s score attack</p>
						<h2>{lab?.arena.result?.toLocaleString()} pts</h2>
						<p>Personal best　{save.arenaBest.toLocaleString()} pts</p>
						{button("Run again　 T", startAttack)}
						{button("Freestyle", () => start(-2))}
						{button("Garage", () => {
							training = false;
							garageMenu();
						})}
					</>
				)}
				{page === "pause" && (
					<>
						{button("Resume", () => go("drive"))}
						{button("Restart", restart)}
						{training
							? button("Garage", () => {
									training = false;
									garageMenu();
								})
							: race?.hunt
								? button("Abandon", abandon)
								: campaign
									? button("Return to career", abandon)
									: null}
					</>
				)}
				{page === "result" && (
					<>
						<p>
							{race?.name}　{" "}
							{Math.max(0, race?.time || 0).toFixed(race?.daily ? 3 : 2)} s
							{race?.curb.penalty
								? ` · includes +${race.curb.penalty} s curb penalty`
								: ""}
						</p>
						<p>
							{race?.hunt
								? race.won
									? "Rewards banked"
									: "Pending rewards reduced"
								: ""}
							　{result}
						</p>
						{campaign && button("Return to career", hub)}
						{(!campaign || !race?.won) && button("Restart", restart)}
						{race?.daily
							? button("Leaderboard", () => board())
							: campaign
								? button("Garage", garageMenu)
								: back}
					</>
				)}
				{page === "garage" && (
					<>
						<p>
							{cars[selected]}　 /　 {owned ? "Owned" : price + " CR"}
						</p>
						{button("Drift arena", () => start(-2))}
						{button("Setup · " + setups[preview], () => {
							preview = (preview + 1) % 3;
							go("garage");
						})}
						<p className="spec">
							Saved · {setups[save.handling[selected]]}
							<br />
							Turn {Math.round(tuning[preview].turn * 100)}%　 Slide{" "}
							{Math.round(tuning[preview].angle * 100)}%<br />
							Grip recovery {Math.round(tuning[preview].returnRate * 100)}%
						</p>
						{button(
							"Apply setup",
							() => {
								save.handling[selected] = preview;
								redraw();
							},
							!owned || save.handling[selected] === preview,
						)}
						{driftButton}
						{button("Next vehicle　 →", () => {
							selected = (selected + 1) % 6;
							preview = save.handling[selected];
							redraw();
						})}
						{button(
							owned
								? selected === save.car
									? "Selected"
									: "Select"
								: campaign
									? "Win chapter " + selected
									: save.rep < rep
										? "Requires " + rep + " REP"
										: "Buy & select",
							() => {
								if (!owned) {
									save.credits -= price;
									save.owned.push(selected);
								}
								equip(selected);
								redraw();
							},
							owned
								? selected === save.car
								: campaign || save.rep < rep || save.credits < price,
						)}
						{button(
							"Paint　 /　 " + (save.paint[selected] + 1),
							() => {
								save.paint[selected] = (save.paint[selected] + 1) % paintCount;
								redraw();
							},
							!owned,
						)}
						{button(
							"Engine " + level + " / 3　" + (level < 3 ? "600 CR" : "MAX"),
							() => {
								save.credits -= 600;
								save.engine[selected]++;
								redraw();
							},
							!owned || level >= 3 || save.credits < 600,
						)}
						<p>Drag to rotate</p>
						{back}
					</>
				)}
				{page === "settings" && (
					<>
						{button(
							"Graphics · " + ["Low", "Medium", "High"][save.quality],
							() => {
								save.quality = (save.quality + 1) % 3;
								redraw();
							},
						)}
						{button("Engine volume · " + save.volume + "%", () => {
							save.volume = (save.volume + 25) % 125;
							redraw();
						})}
						{difficulty}
						{driftButton}
						{button(
							"Stability assist · " + (save.assist ? "On" : "Off"),
							() => {
								toggleStability();
								redraw();
							},
						)}
						{button("Reduced motion · " + (save.reduced ? "On" : "Off"), () => {
							save.reduced = 1 - save.reduced;
							redraw();
						})}
						{button("Performance HUD · " + (stats ? "On" : "Off"), () => {
							stats = !stats;
							redraw();
						})}
						{button("Export save", backup)}
						{button("Import save", () => restore(redraw))}
						{button("Reset arcade save", () => erase(redraw))}
						{back}
					</>
				)}
				{page === "statistics" && (
					<>
						<p>
							{save.wins} wins　 /　 {save.runs} runs
						</p>
						<p>
							{(save.meters.reduce((a, b) => a + b, 0) / 1000).toFixed(1)} km ·{" "}
							{explored}/6 districts
							<br /> {save.earned} CR earned · Drift {Math.floor(save.drift)}
							<br />
							Favorite · {cars[save.meters.indexOf(Math.max(...save.meters))]}
							<br />
							Escapes {save.escapes}/{save.attempts} · Captures {save.captures}
							<br />
							Best chain {Math.floor(save.chain)} pts
							<br />
							Best heat {save.heat} · Survival {save.longest.toFixed(1)}s<br />
							{save.wins > 0 && "First ignition · Gold paint"}
							<br />
							{save.heat >= 3 && "Lockdown survivor"}
							<br />
							{save.heat >= 5 && "Blackout legend · Ice paint"}
						</p>
						{back}
						{events.map((e, i) => (
							<p key={e.name}>
								{e.name}　 <b>{record(i)}</b>
							</p>
						))}
						{back}
					</>
				)}
			</section>
			<article>
				<small>
					0{(page === "garage" ? selected : save.car) + 1}　 /　 STREET CLASS
				</small>
				<br />
				{cars[page === "garage" ? selected : save.car]}
			</article>
			<footer>
				{campaign ? "ROAD TO REDLINE" : "NEON DISTRICT"}　 <b>●</b>　{" "}
				{campaign ? "LOCAL SAVE" : "GARAGE 01"}
			</footer>
		</main>
	);
}
function MainMenu() {
	const { page } = useUI();
	if (page === "home") return null;
	function leave() {
		const live = ["drive", "pause", "map", "photo"].includes(page);
		if (
			live &&
			((race && !race.done) || training) &&
			!window.confirm("Leave this run and return to the main menu?")
		)
			return;
		if (live && race?.hunt && !race.done) abandon();
		race = null;
		training = false;
		mission = undefined;
		if (campaign) changeMode(false);
		else go("home");
	}
	return (
		<button type="button" className="main-menu" onClick={leave}>
			Main menu
		</button>
	);
}
createRoot(document.getElementById("root")!).render(
	<>
		<App />
		<MainMenu />
	</>,
);
