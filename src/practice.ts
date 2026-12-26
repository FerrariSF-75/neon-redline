import * as T from "three";
import { box, flat } from "./car";
import type { Driver } from "./drive";
import { zoneBonus, assists, setups } from "./drift";
export const boundary = (x: number, z: number) => ({
	x: Math.max(-201, Math.min(201, x)),
	z: Math.max(-201, Math.min(201, z)),
	width: 14,
});
const zones = [
	[-89, -66, 58],
	[91, 60, 67],
];
export function practice(scene: T.Scene) {
	const group = new T.Group();
	scene.add(group);
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = 3072;
	const c = canvas.getContext("2d")!;
	c.scale(3072 / 440, 3072 / 440);
	c.translate(220, 220);
	c.fillStyle = "#252837";
	c.fillRect(-220, -220, 440, 440);
	for (let i = -220; i < 220; i += 10) {
		c.fillStyle = "#323648";
		c.fillRect(-220, i, 440, 0.1);
		c.fillRect(i, -220, 0.1, 440);
	}
	c.lineJoin = "round";
	const track = new Path2D();
	track.moveTo(0, 184);
	track.bezierCurveTo(224, 184, 218, 82, 174, -80);
	track.bezierCurveTo(137, -210, -75, -234, -171, -130);
	track.bezierCurveTo(-222, -63, -192, 90, -156, 134);
	track.lineTo(-88, 67);
	track.lineTo(-40, 143);
	track.bezierCurveTo(25, 160, 43, 55, -14, 21);
	track.bezierCurveTo(-80, -23, 80, -56, 38, -146);
	for (const [color, w] of [
		["#00e5ff", 24],
		["#171b27", 23],
		["#d8dfec", 0.25],
	] as const) {
		c.strokeStyle = color;
		c.lineWidth = w;
		if (w < 1) c.setLineDash([4, 5]);
		c.stroke(track);
	}
	c.setLineDash([]);
	for (const [x, z, r] of zones) {
		for (const radius of [r - 11, r + 11]) {
			c.beginPath();
			c.arc(x, z, radius, 0, Math.PI * 2);
			c.lineWidth = 0.5;
			c.strokeStyle = "#ff387d";
			c.stroke();
		}
		c.fillStyle = "#ff387d";
		c.font = "italic bold 7px sans-serif";
		c.fillText("SLIDE  //  +500", x - 23, z);
	}
	const map = new T.CanvasTexture(canvas);
	map.colorSpace = T.SRGBColorSpace;
	map.anisotropy = 8;
	const floor = new T.Mesh(
		new T.PlaneGeometry(440, 440),
		new T.MeshStandardMaterial({ map, envMapIntensity: 0.12 }),
	);
	floor.rotation.x = -Math.PI / 2;
	group.add(floor);
	const steel = flat("#101423"),
		light = flat("#48faff");
	for (const s of [-1, 1]) {
		for (const [m, h] of [
			[steel, 2],
			[light, 4],
		] as const) {
			box(group, m, s * 217, h, 0, 1, h === 2 ? 4 : 0.28, 435);
			box(group, m, 0, h, s * 217, 435, h === 2 ? 4 : 0.28, 1);
		}
		for (let i = -200; i <= 200; i += 40) {
			const h = 24 + 23 * Math.sin(i) * s;
			box(group, steel, i, h / 2, s * 230, 33, h, 20);
			box(group, light, i, h, s * 230, 33, 0.6, 20);
		}
	}
	let zone = -1,
		distance = 0;
	return {
		group,
		reset() {
			zone = -1;
			distance = 0;
		},
		tick(p: Driver, dt: number) {
			const i = zones.findIndex(
				([x, z, r]) => Math.abs(Math.hypot(p.x - x, p.z - z) - r) < 11,
			);
			if (zone !== i || !p.scoring) distance = 0;
			zone = i;
			if (i >= 0 && p.scoring) {
				distance += dt * p.v;
				if (distance >= 45) {
					zoneBonus(p, 500);
					distance = 0;
				}
			}
		},
		draw(p: Driver, mode: number, setup: number) {
			const label = document.querySelector("aside");
			if (label)
				label.textContent =
					"Drift lab  /  " + assists[mode] + "  /  " + setups[setup];
			const hint = document.getElementById("hint");
			if (hint)
				hint.textContent = "Space + steer · Slide　 R · Restart　 Esc · Garage";
			const info = document.getElementById("info");
			if (info)
				info.textContent =
					zone >= 0
						? "Ring　" + Math.floor(distance) + " / 45 m"
						: "Slide 45 m inside a pink ring";
			const ctx = document
				.querySelector<HTMLCanvasElement>("#map")
				?.getContext("2d");
			if (ctx) {
				ctx.resetTransform();
				ctx.drawImage(canvas, 0, 0, 320, 320);
				ctx.translate(160 + (p.x * 320) / 440, 160 + (p.z * 320) / 440);
				ctx.rotate(p.a);
				ctx.fillStyle = "white";
				ctx.beginPath();
				ctx.moveTo(0, -11);
				ctx.lineTo(7, 8);
				ctx.lineTo(-7, 8);
				ctx.fill();
			}
		},
	};
}
export function telemetry(p: Driver, practice: boolean) {
	const el = document.getElementById("slide");
	if (!el) return;
	el.hidden = !practice && p.blend < 0.02 && !p.grace && !p.flash;
	el.style.setProperty(
		"--angle",
		Math.max(1, Math.min(99, 50 + p.angle * 0.75)) + "%",
	);
	const text = el.querySelector("div");
	if (text)
		text.textContent =
			(p.phase === "Sustained"
				? "DRIFTING"
				: p.phase === "Transition"
					? "SWITCHING"
					: p.phase === "Recovery"
						? "GRIP RETURN"
						: p.phase === "Initiation"
							? "DRIFT IN"
							: p.phase) +
			"　" +
			Math.round(p.angle) +
			"°　×" +
			p.mult.toFixed(1);
	const sub = el.querySelector("small");
	el.dataset.live = p.scoring ? "yes" : "no";
	if (sub)
		sub.textContent =
			(p.flash ? p.notice + " · " : p.scoring ? "SCORING · " : "") +
			Math.floor(p.chain) +
			" chain  /  " +
			Math.floor(p.points) +
			" pts　" +
			p.clean.toFixed(1) +
			"s";
}
export function tires(ctx: AudioContext) {
	const data = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate),
		samples = data.getChannelData(0);
	for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
	const noise = ctx.createBufferSource(),
		band = ctx.createBiquadFilter(),
		gain = ctx.createGain();
	noise.buffer = data;
	noise.loop = true;
	band.type = "bandpass";
	band.Q.value = 14;
	gain.gain.value = 0;
	noise.connect(band).connect(gain).connect(ctx.destination);
	noise.start();
	return (amount: number, speed: number) => {
		band.frequency.setTargetAtTime(
			720 + speed * 7 + amount * 330,
			ctx.currentTime,
			0.06,
		);
		gain.gain.setTargetAtTime(amount * 0.4, ctx.currentTime, 0.045);
	};
}
