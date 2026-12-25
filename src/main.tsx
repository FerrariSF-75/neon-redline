import { nearest, nodes, height, district, districts, route } from "./roads";
import { createRoot } from "react-dom/client";
import { create } from "zustand";
import "@fontsource/orbitron/latin-900.css";
import "@fontsource/barlow-condensed/latin-700.css";
import "./style.css";
import { course } from "./course";
import { begin, events, update, type Race } from "./race";
import {
	backup,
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
const { stream, renderer, scene, camera, city, bay, auto } = world();
const useUI = create(() => ({ page: "home" }));
const go = (page: string) => useUI.setState({ page });
let p = spawn(),
	k: Record<string, boolean> = {},
	view = 0,
	acc = 0,
	last = performance.now();
let prev = spawn(),
	heading = 0,
	fov = 60;
const track = course(city);
let race: Race | null = null,
	result = "",
	selected = save.car,
	angle = 0;
let engine: OscillatorNode, gain: GainNode;
let garage = 24;
function reset() {
	const [x, z] = race ? race.path[race.next - 1] : nodes[garage];
	const next = race ? race.path[race.next] : route([garage, garage - 4])[1];
	const n = p.n,
		hp = p.hp;
	p = spawn(x, z);
	if (race) {
		p.n = n;
		p.hp = hp;
	}
	if (next) p.a = Math.atan2(next[0] - x, z - next[1]);
	prev = { ...p };
	acc = 0;
	heading = p.a;
	fov = 60;
}
function start(id = -1) {
	if (!engine) {
		const ctx = new AudioContext();
		engine = ctx.createOscillator();
		gain = ctx.createGain();
		gain.gain.value = 0;
		engine.type = "triangle";
		engine.connect(gain).connect(ctx.destination);
		engine.start();
	}
	race = id < 0 ? null : begin(id, save.difficulty);
	p = spawn();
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
	k[alias[e.code] || e.code] = true;
	if (e.repeat) return;
	const { page } = useUI.getState();
	if (e.code === "Escape")
		go(page === "drive" ? "pause" : page === "pause" ? "drive" : "home");
	if (page === "map" || page === "photo") {
		go("drive");
		return;
	}
	if (page !== "drive") return;
	if (e.code === "KeyF" && !race && near() >= 0) start(near());
	if (e.code === "KeyM") go("map");
	if (e.code === "KeyP") go("photo");
	if (e.code === "KeyR") reset();
	if (e.code === "KeyC") view = (view + 1) % 3;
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
	bay.visible = menu;
	city.visible = !menu;
	const w = innerWidth,
		h = innerHeight;
	camera.setViewOffset(w, h, menu && w > 700 ? -w * 0.14 : 0, 0, w, h);
	const { g, wheels } = auto;
	const id = page === "garage" ? selected : save.car;
	auto.paint.color.set(colors[save.paint[id]]);
	g.scale.set(
		[1, 0.98, 1.09, 1, 1.07, 1.04][id],
		[1, 0.95, 1.02, 1.1, 0.89, 0.84][id],
		[1, 1.04, 1.1, 1.15, 1.05, 0.97][id],
	);
	if (engine) {
		engine.frequency.value = 43 + id * 6 + (Math.abs(p.v) % 14) * 6;
		gain.gain.value = page === "drive" ? save.volume * 0.001 : 0;
	}
	if (menu) {
		auto.body.rotation.set(0, 0, 0);
		auto.body.position.y = 0;
		g.rotation.x = 0;
		g.position.set(0, 0, 0);
		g.rotation.y = page === "garage" ? angle : 0;
		camera.fov = 38;
		camera.position
			.set(-5.5 + Math.sin(now * 0.00031) * 0.45, 1.72, 5.6)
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
						Space: pad.buttons[0]?.pressed,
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
						id * 1.05 + save.engine[id] * 2,
						[1, 1.13, 0.86, 0.95, 1.06, 0.94][id],
						nearest,
						id,
						save.difficulty,
					);
				if (race) {
					if (
						race.id === 3 &&
						Math.abs(p.z - race.path[race.next][1] - 41) < 1 &&
						Math.abs(p.x + 120 - 9 * Math.sin(race.time * 2)) < 3
					)
						p.v *= 0.96;
					update(race, p, step);
					if (race.done) {
						result = reward(race);
						go("result");
						break;
					}
				}
			}
		}
		const pose = interpolate(prev, p, acc / step);
		const { x, z, a, v } = pose;
		stream(x, z, save.quality);
		const y = height(x, z),
			slope =
				(height(x + Math.sin(a) * 2, z - Math.cos(a) * 2) -
					height(x - Math.sin(a) * 2, z + Math.cos(a) * 2)) /
				4;
		g.position.set(x, y + 0.015, z);
		g.rotation.order = "YXZ";
		g.rotation.x = slope;
		g.rotation.y = -a;
		auto.body.rotation.set(pose.pitch, 0, pose.roll);
		auto.body.position.y = -pose.compression;
		auto.glow.color.set(p.boost ? 0x00e5ff : p.v < 0 ? 0xffffff : 0xff0033);
		wheels.forEach((wheel, i) => {
			wheel.rotation.x = -pose.travel / 0.4;
			if (i % 2 === 0 && wheel.parent)
				wheel.parent.rotation.y = -pose.steer * 0.45;
		});
		auto.glow.intensity = k.KeyS || p.boost ? 12 : 3;
		heading += (a - heading) * (1 - Math.exp(-dt * 10));
		const dir = view === 2 ? a : heading;
		const behind = [8.4, 5.5, -1.16][view];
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
			(59 + Math.abs(v) * 0.17 + (p.boost ? 6 : 0) - fov) *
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
		track(race, p);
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
		if (hint && !race)
			hint.textContent =
				near() >= 0
					? "F · Start " + events[near()].name
					: "WASD Drive　 Space Drift　 Shift Boost　 C Camera　 M Map　 P Photo　 R Reset　 Esc Pause";
		const hud = document.getElementById("speed");
		if (hud)
			hud.textContent =
				Math.round(Math.abs(p.v) * 3.6) +
				" KM/H   " +
				(p.v < 0 ? "R" : "D" + (1 + Math.floor(p.v / 14))) +
				"\nN₂O " +
				Math.round(p.n) +
				"%  ·  HP " +
				Math.round(p.hp);
	}
	camera.updateProjectionMatrix();
	renderer.render(scene, camera);
	requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.onpointermove = (e) => {
	if (e.buttons) angle += e.movementX * 0.01;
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
	const back = button("Back", () => go("home"));
	if (page === "photo") return null;
	if (page === "drive" || page === "map")
		return (
			<>
				<aside>Vanta City　 /　 Neon district</aside>
				<footer id="hint" />
				<div id="info" />
				{stats && <div id="perf" />}
				<canvas id="map" width="220" height="220" className={page} />
				<strong id="speed" />
			</>
		);
	const owned = save.owned.includes(selected),
		price = selected * 1200,
		rep = selected * 50,
		level = save.engine[selected];
	return (
		<main>
			<header>
				<b>{"///"}</b>　 VANTA CITY　 <span> /　 NIGHT SESSION</span>
			</header>
			<div id="wallet">
				LV {1 + Math.floor(save.rep / 100)}　　 {save.rep} REP　　{" "}
				<b>{save.credits} CR</b>
			</div>
			<section>
				{page === "home" ? (
					<>
						<h1>
							NEON
							<br />
							<em>REDLINE</em>
						</h1>
						{button("Quick race", () => start(0))}
						{button("Free roam", () => start())}
						{button("Events", () => go("events"))}
						{button("Garage", () => {
							selected = save.car;
							go("garage");
						})}
						{button("Settings", () => go("settings"))}
						{button("Records", () => go("records"))}
					</>
				) : (
					<h2>
						{page === "result" ? (race?.won ? "Victory" : "Run over") : page}
					</h2>
				)}
				{page === "pause" && (
					<>
						{button("Resume", () => go("drive"))}
						{button("Restart", () => start(race?.id))}
						{button("Main menu", () => go("home"))}
					</>
				)}
				{page === "result" && (
					<>
						<p>
							{race?.name}　 {race?.time.toFixed(2)} s
						</p>
						<p>{result}</p>
						{button("Restart", () => start(race?.id))}
						{back}
					</>
				)}
				{page === "events" && (
					<>
						{events.map((e, i) =>
							button(
								e.name +
									(save.rep < e.rep
										? " · " + e.rep + " REP"
										: e.limit
											? " · " + e.limit + "s"
											: ""),
								() => start(i),
								save.rep < e.rep,
							),
						)}
						<p>
							Pass each gate in order
							<br />
							Avoid red beams in Blackout
						</p>
						{back}
					</>
				)}
				{page === "garage" && (
					<>
						<p>
							{cars[selected]}　 /　 {owned ? "Owned" : price + " CR"}
						</p>
						{button("Next vehicle　 →", () => {
							selected = (selected + 1) % 6;
							redraw();
						})}
						{button(
							owned
								? selected === save.car
									? "Selected"
									: "Select"
								: save.rep < rep
									? "Requires " + rep + " REP"
									: "Buy & select",
							() => {
								if (!owned) {
									save.credits -= price;
									save.owned.push(selected);
								}
								save.car = selected;
								redraw();
							},
							owned
								? selected === save.car
								: save.rep < rep || save.credits < price,
						)}
						{button(
							"Paint　 /　 " + (save.paint[selected] + 1),
							() => {
								save.paint[selected] = (save.paint[selected] + 1) % 6;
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
						{button(
							"Rivals · " + (save.difficulty * 100).toFixed() + "%",
							() => {
								save.difficulty =
									save.difficulty >= 1.2 ? 0.8 : save.difficulty + 0.2;
								redraw();
							},
						)}
						{button("Performance HUD · " + (stats ? "On" : "Off"), () => {
							stats = !stats;
							redraw();
						})}
						{button("Export save", backup)}
						{button("Import save", () => restore(redraw))}
						{button("Reset career", () => erase(redraw))}
						{back}
					</>
				)}
				{page === "records" && (
					<>
						<p>
							{save.wins} wins　 /　 {save.runs} runs
						</p>
						{events.map((e, i) => (
							<p key={e.name}>
								{e.name}　{" "}
								<b>{save.best[i] ? save.best[i].toFixed(2) + " s" : "—"}</b>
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
				NEON DISTRICT　 <b>●</b>　 GARAGE 01
			</footer>
		</main>
	);
}
createRoot(document.getElementById("root")!).render(<App />);
