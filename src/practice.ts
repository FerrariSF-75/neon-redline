import * as T from "three";
import { box, flat } from "./car";
import type { Driver } from "./drive";
import { assists, setups } from "./drift";
import {
	activities,
	arenaChallenges,
	clearColor,
	coursePath,
	gates,
	sweepLine,
} from "./arena";
export const boundary = (x: number, z: number) => ({
	x: Math.max(-201, Math.min(201, x)),
	z: Math.max(-201, Math.min(201, z)),
	width: 14,
});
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
	const track = new Path2D(coursePath);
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
	c.font = "italic bold 7px sans-serif";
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
	const arena = arenaChallenges();
	const base = document.createElement("canvas");
	base.width = base.height = canvas.width;
	base.getContext("2d")!.drawImage(canvas, 0, 0);
	const gateLamps = gates.map(([x, z]) => {
		const m = flat("#ffbc50");
		for (const side of [-1, 1]) {
			box(group, m, x + side * 14, 3.4, z, 0.52, 6.8, 0.52);
			box(group, m, x + side * 11.8, 6.8, z, 4.9, 0.48, 0.5);
		}
		return m;
	});
	const posts = flat("#68768d");
	const white = flat("#ddffff");
	for (let i = -180; i <= 180; i += 90)
		for (const side of [-1, 1]) {
			for (const [x, z] of [
				[i, side * 216],
				[side * 216, i],
			]) {
				box(group, posts, x, 10, z, 0.45, 20, 0.45);
				box(group, white, x, 20, z, x === i ? 9 : 0.8, 1.3, x === i ? 0.8 : 9);
			}
		}
	function repaint() {
		c.drawImage(base, -220, -220, 440, 440);
		for (const [i, a] of activities.entries()) {
			const done = arena.done.has(i);
			const color = done ? clearColor : a.color;
			c.strokeStyle = color;
			c.fillStyle = color + "24";
			c.lineWidth = 1.05;
			c.beginPath();
			if (i === 2) {
				for (const [x, z] of gates) c.lineTo(x, z);
				c.setLineDash([3, 3]);
				c.stroke();
				c.setLineDash([]);
				gates.forEach(([x, z], j) => {
					c.fillRect(x - 14, z - 4, 28, 8);
					c.strokeRect(x - 14, z - 4, 28, 8);
					c.fillStyle = color;
					c.fillText(String(j + 1), x, z + 2.6);
					c.fillStyle = color + "24";
				});
			} else if (i === 4) {
				for (const [x, z] of sweepLine) c.lineTo(x, z - a.r);
				for (const [x, z] of [...sweepLine].reverse()) c.lineTo(x, z + a.r);
				c.closePath();
				c.fill();
				c.stroke();
			} else {
				c.arc(a.x, a.z, i < 2 ? a.r + 11 : a.r, 0, Math.PI * 2);
				if (i < 2) {
					c.moveTo(a.x + a.r - 11, a.z);
					c.arc(a.x, a.z, a.r - 11, 0, Math.PI * 2, true);
				}
				c.fill("evenodd");
				c.stroke();
				c.beginPath();
				c.setLineDash([2, 2]);
				c.lineWidth = 0.55;
				c.arc(a.x, a.z, i < 2 ? a.r : a.r - 3, 0, Math.PI * 2);
				c.stroke();
				c.setLineDash([]);
			}
			if (i === 2) continue;
			c.fillStyle = color;
			c.textAlign = "center";
			c.fillText(
				a.letter + "  //  " + (done ? "CLEAR" : a.name.toUpperCase()),
				a.x,
				a.z + 2,
			);
		}
		map.needsUpdate = true;
	}
	repaint();
	const pin = new T.Vector3();
	function markers(p: Driver, camera: T.Camera, now: number) {
		camera.updateMatrixWorld();
		const focus = arena.target(p);
		const taken: number[][] = [];
		for (const i of [focus, ...activities.keys()]) {
			if (i < 0 || taken.some((v) => v[2] === i)) continue;
			const el = document.getElementById("beacon-" + i);
			if (!el) continue;
			const a = activities[i];
			const [x, z] = i === 2 ? gates[arena.gate] : [a.x, a.z];
			const d = Math.hypot(p.x - x, p.z - z);
			pin
				.set(
					x,
					Math.min(23, 5 + d * 0.08) + 0.55 * Math.sin(now * 0.002 + i),
					z,
				)
				.project(camera);
			const left = ((pin.x + 1) * innerWidth) / 2;
			let top = ((1 - pin.y) * innerHeight) / 2;
			el.hidden =
				pin.z > 1 ||
				pin.z < 0 ||
				d < 12 ||
				left < 74 ||
				left > innerWidth - 74 ||
				top < 84 ||
				top > innerHeight * 0.72;
			if (el.hidden) continue;
			if (
				taken.some(
					([x, y]) => Math.abs(left - x) < 149 && Math.abs(top - y) < 53,
				)
			)
				top -= 58;
			if (
				top < 92 ||
				taken.some(
					([x, y]) => Math.abs(left - x) < 149 && Math.abs(top - y) < 53,
				)
			) {
				el.hidden = true;
				continue;
			}
			taken.push([left, top, i]);
			el.style.transform =
				"translate(" +
				Math.round(left) +
				"px," +
				Math.round(top) +
				"px) translate(-50%,-100%)";
			el.style.opacity = arena.done.has(i) ? "0.62" : "1";
			el.querySelector("small")!.textContent = arena.done.has(i)
				? "Clear"
				: (i === 2 ? "Gate " + (arena.gate + 1) + " · " : "") +
					Math.round(d) +
					" m";
		}
		const driver = document.getElementById("arena-driver");
		driver?.setAttribute(
			"transform",
			"translate(" +
				p.x +
				" " +
				p.z +
				") rotate(" +
				(p.a * 180) / Math.PI +
				")",
		);
		for (const i of activities.keys())
			document
				.getElementById("focus-" + i)
				?.setAttribute("opacity", i === focus ? "1" : "0");
		const dest = activities[arena.pinned];
		document
			.getElementById("arena-guide")
			?.setAttribute(
				"d",
				dest ? "M" + p.x + " " + p.z + " L" + dest.x + " " + dest.z : "",
			);
	}
	return {
		group,
		arena,
		reset(timed = false) {
			arena.reset(timed);
			repaint();
		},
		tick(p: Driver, dt: number) {
			const changed = arena.tick(p, dt);
			if (changed) repaint();
			return changed;
		},
		draw(
			p: Driver,
			mode: number,
			setup: number,
			camera: T.Camera,
			now: number,
		) {
			const label = document.querySelector("aside");
			if (label)
				label.textContent =
					"Drift lab  /  " + assists[mode] + "  /  " + setups[setup];
			const hint = document.getElementById("hint");
			if (hint)
				hint.textContent =
					"Space + turn · Slide　 T · Score attack　 R · Reset　 Backspace · Garage";
			const info = document.getElementById("info");
			if (info) info.textContent = arena.label(p);
			const status = document.getElementById("lab-status");
			if (status)
				status.textContent =
					(arena.remaining
						? "Score attack　" + arena.remaining.toFixed(1) + " s　 /　"
						: "") +
					arena.done.size +
					" / 6 clear";
			for (const [i, m] of gateLamps.entries())
				m.color.set(
					arena.done.has(2) || arena.gate > i
						? clearColor
						: arena.gate === i
							? "#fff7ac"
							: "#ffac32",
				);
			markers(p, camera, now);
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
