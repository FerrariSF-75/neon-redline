import {
	districts,
	centers,
	edges,
	nodes,
	navigate,
	type Point,
} from "./roads";
import { point, events, rival, type Race } from "./race";
import type { Driver } from "./drive";
export const atlas = {
	zoom: 1,
	x: 0,
	z: 0,
	selected: 0,
	destination: -1,
	nav: [] as Point[],
	last: 0,
};
export function selectMap(e: MouseEvent) {
	const rect = (e.target as HTMLCanvasElement).getBoundingClientRect();
	const x =
			(((e.clientX - rect.left) / rect.width - 0.5) * 4000) / atlas.zoom +
			atlas.x,
		z =
			(((e.clientY - rect.top) / rect.height - 0.5) * 4000) / atlas.zoom +
			atlas.z;
	let best = Infinity;
	for (const [i, [u, v]] of [
		...events.map((e) => e.path[0]),
		...centers,
	].entries()) {
		const d = Math.hypot(x - u, z - v);
		if (d < best) {
			best = d;
			atlas.selected = i;
		}
	}
}
export function drawMap(p: Driver, r: Race | null, now: number) {
	const canvas = document.querySelector<HTMLCanvasElement>("#map"),
		c = canvas?.getContext("2d");
	if (!canvas || !c) return;
	const full = canvas.className === "map",
		scale = full ? atlas.zoom * 0.25 : 0.7,
		size = canvas.width;
	c.resetTransform();
	c.shadowBlur = 0;
	c.clearRect(0, 0, size, size);
	c.translate(size / 2, size / 2);
	if (!full) c.rotate(-p.a + p.slip);
	c.scale(scale, scale);
	c.translate(full ? -atlas.x : -p.x, full ? -atlas.z : -p.z);
	const path = (pts: Point[], color: string, width: number) => {
		c.strokeStyle = color;
		c.lineWidth = width / scale;
		c.beginPath();
		for (const [x, z] of pts) c.lineTo(x, z);
		c.stroke();
	};
	const dot = ([x, z]: Point, color: string, radius: number) => {
		c.fillStyle = color;
		c.beginPath();
		c.arc(x, z, radius / scale, 0, Math.PI * 2);
		c.fill();
	};
	if (full) {
		for (const x of [-630, 630])
			path(
				[
					[x, -2000],
					[x, 2000],
				],
				"#2e3551",
				2,
			);
		path(
			[
				[-2000, 0],
				[2000, 0],
			],
			"#2e3551",
			2,
		);
		c.fillStyle = "#abbcd6";
		c.font = "bold " + 23 / scale + "px sans-serif";
		c.textAlign = "center";
		centers.forEach(([x, z], i) => {
			c.fillText(districts[i].toUpperCase(), x, z - 720);
		});
	}
	for (const e of edges) path(e.path, "#508798", full ? 4 : 10);
	if (!r && atlas.destination >= 0 && now - atlas.last > 900) {
		atlas.nav = navigate(p.x, p.z, atlas.destination);
		atlas.last = now;
	}
	if (!r && atlas.destination >= 0) path(atlas.nav, "#fff476", 5);
	if (r) {
		path(r.line.slice((r.next - 1) * 10), "#00ffff", 5);
		if (r.hunt) {
			for (let i = r.next; i < r.path.length; i++) {
				const zone = r.zones[i];
				if (zone.spent) continue;
				const { x, z } = point(r.path, i, zone.lane);
				if (i === r.next) dot([x, z], "white", full ? 10 : 9);
				dot([x, z], "#080d19", full ? 7 : 6);
				dot(
					[x, z],
					zone.hazard ? "#ff2142" : zone.repair ? "#40ff8c" : "#ffd429",
					full ? 5 : 4,
				);
			}
		} else if (!r.done) dot(r.path[r.next], "white", 7);
		r.bots.forEach((_, i) => {
			const b = rival(r, i);
			dot([b.x, b.z], r.hunt ? "#ff3854" : "#efa83a", 5);
		});
	}
	if (!r && full && atlas.selected < 18)
		path(events[atlas.selected].line, "#00e5ff", 6);
	if (!r || (full && !r.hunt)) {
		events.forEach((e, i) => {
			if (full && atlas.selected === i) dot(e.path[0], "white", 17);
			dot(e.path[0], i >= 16 ? "#ffb000" : "#ff2d78", full ? 11 : 7);
		});
		centers.forEach(([x, z], i) => {
			c.fillStyle = full && atlas.selected === 18 + i ? "white" : "#00efda";
			c.fillRect(x - 10 / scale, z - 10 / scale, 20 / scale, 20 / scale);
		});
	}
	c.translate(p.x, p.z);
	c.rotate(p.a);
	c.scale(1 / scale, 1 / scale);
	c.fillStyle = "white";
	c.shadowColor = "#00ffff";
	c.shadowBlur = 10 + 5 * Math.sin(now * 0.004);
	c.beginPath();
	c.moveTo(0, -16);
	c.lineTo(-10, 11);
	c.lineTo(0, 7);
	c.lineTo(10, 11);
	c.fill();
}
