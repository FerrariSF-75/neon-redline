import { centers, edges, navigate, type Point } from "./roads";
import { events, point, rival, type Race } from "./race";
import type { Driver } from "./drive";
import { drawAtlasBase, drawDistrictNames, drawMapScale } from "./atlasArt";

export const atlas = {
	zoom: 1,
	x: 0,
	z: 0,
	selected: 0,
	destination: -1,
	nav: [] as Point[],
	last: 0,
};
export const markerPoints = [...events.map((e) => e.path[0]), ...centers];
const city = bounds(edges.flatMap((e) => e.path));

function bounds(points: Point[]) {
	let left = Infinity,
		right = -Infinity,
		top = Infinity,
		bottom = -Infinity;
	for (const [x, z] of points) {
		left = Math.min(left, x);
		right = Math.max(right, x);
		top = Math.min(top, z);
		bottom = Math.max(bottom, z);
	}
	return {
		x: (left + right) / 2,
		z: (top + bottom) / 2,
		width: right - left,
		height: bottom - top,
	};
}
function fitScale(rect: DOMRect, area: typeof city) {
	return Math.min(
		Math.max(1, rect.width - 64) / Math.max(1, area.width),
		Math.max(1, rect.height - 84) / Math.max(1, area.height),
	);
}
export function fitAtlas(canvas: HTMLCanvasElement, route?: Point[]) {
	const area = route ? bounds(route) : city,
		rect = canvas.getBoundingClientRect();
	atlas.x = area.x;
	atlas.z = area.z;
	atlas.zoom = Math.min(
		6,
		Math.max(1, fitScale(rect, area) / fitScale(rect, city)),
	);
}
export function panAtlas(canvas: HTMLCanvasElement, dx: number, dy: number) {
	const scale = fitScale(canvas.getBoundingClientRect(), city) * atlas.zoom;
	atlas.x = Math.max(
		city.x - city.width / 2,
		Math.min(city.x + city.width / 2, atlas.x - dx / scale),
	);
	atlas.z = Math.max(
		city.z - city.height / 2,
		Math.min(city.z + city.height / 2, atlas.z - dy / scale),
	);
}
export function zoomAtlas(
	canvas: HTMLCanvasElement,
	factor: number,
	x?: number,
	y?: number,
) {
	const rect = canvas.getBoundingClientRect(),
		before = atlas.zoom * fitScale(rect, city);
	atlas.zoom = Math.min(6, Math.max(1, atlas.zoom * factor));
	if (atlas.zoom === 1) {
		fitAtlas(canvas);
		return;
	}
	const after = atlas.zoom * fitScale(rect, city);
	const offsetX = x === undefined ? 0 : x - rect.left - rect.width / 2;
	const offsetY = y === undefined ? 0 : y - rect.top - rect.height / 2;
	panAtlas(
		canvas,
		offsetX * (1 - after / before),
		offsetY * (1 - after / before),
	);
}
export function selectMap(canvas: HTMLCanvasElement, x: number, y: number) {
	const rect = canvas.getBoundingClientRect(),
		scale = fitScale(rect, city) * atlas.zoom;
	const u = (x - rect.left - rect.width / 2) / scale + atlas.x,
		v = (y - rect.top - rect.height / 2) / scale + atlas.z;
	let best = 18 / scale;
	for (const [i, p] of markerPoints.entries()) {
		const d = Math.hypot(p[0] - u, p[1] - v);
		if (d < best) {
			best = d;
			atlas.selected = i;
		}
	}
}
let roads: { line: Path2D; width: number }[] | undefined;
function roadLines() {
	roads ??= edges.map((e) => {
		const line = new Path2D();
		for (const [x, z] of e.path) line.lineTo(x, z);
		return { line, width: e.width };
	});
	return roads;
}

const raceColor = "#ff6591",
	huntColor = "#ffbe5b",
	garageColor = "#61dfc8",
	routeColor = "#80f1fa";
function marker(
	c: CanvasRenderingContext2D,
	p: Point,
	i: number,
	scale: number,
	selected: boolean,
) {
	const garage = i >= events.length,
		hunt = !garage && events[i].kind === "Manhunt";
	c.save();
	c.translate(...p);
	c.scale(1 / scale, 1 / scale);
	if (selected) {
		c.strokeStyle = "#f9fcff";
		c.lineWidth = 1.5;
		c.beginPath();
		c.arc(0, 0, 11, 0, Math.PI * 2);
		c.stroke();
	}
	c.fillStyle = garage ? garageColor : hunt ? huntColor : raceColor;
	c.strokeStyle = "#071320";
	c.lineWidth = 2;
	c.beginPath();
	if (garage) {
		c.rect(-5, -5, 10, 10);
	} else if (hunt) {
		c.moveTo(0, -7);
		c.lineTo(7, 0);
		c.lineTo(0, 7);
		c.lineTo(-7, 0);
		c.closePath();
	} else {
		c.arc(0, 0, 5.5, 0, Math.PI * 2);
	}
	c.fill();
	c.stroke();
	c.restore();
}

export function drawMap(p: Driver, r: Race | null, now: number) {
	const canvas = document.querySelector<HTMLCanvasElement>("#map"),
		c = canvas?.getContext("2d");
	if (!canvas || !c) return;
	const full = canvas.classList.contains("map");
	const rect = canvas.getBoundingClientRect(),
		width = full ? rect.width : 320,
		height = full ? rect.height : 320;
	if (!width || !height) return;
	const dpr = full ? Math.min(window.devicePixelRatio || 1, 2) : 1;
	const w = Math.round(width * dpr),
		h = Math.round(height * dpr);
	if (canvas.width !== w || canvas.height !== h) {
		canvas.width = w;
		canvas.height = h;
	}
	const scale = full ? fitScale(rect, city) * atlas.zoom : 0.7;
	c.setTransform(dpr, 0, 0, dpr, 0, 0);
	c.clearRect(0, 0, width, height);
	c.save();
	c.translate(width / 2, height / 2);
	if (!full) c.rotate(-p.a + p.slip);
	c.scale(scale, scale);
	c.translate(full ? -atlas.x : -p.x, full ? -atlas.z : -p.z);
	c.lineJoin = "round";
	c.lineCap = "round";
	if (full) drawAtlasBase(c, scale);
	// Separating each carriageway from the ground keeps narrow streets legible.
	c.strokeStyle = "#091522";
	for (const road of roadLines()) {
		c.lineWidth = (full ? (road.width >= 9 ? 6 : 4.5) : 16) / scale;
		c.stroke(road.line);
	}
	for (const road of roadLines()) {
		c.strokeStyle = full
			? road.width >= 9
				? "#b2d0db"
				: "#779baa"
			: "#6d9db3";
		c.lineWidth = (full ? (road.width >= 9 ? 3.1 : 2.1) : 11) / scale;
		c.stroke(road.line);
	}
	function path(pts: Point[], color: string, width: number, from = 0) {
		const ctx = c!;
		ctx.beginPath();
		for (let i = from; i < pts.length; i++) ctx.lineTo(...pts[i]);
		ctx.strokeStyle = color;
		ctx.lineWidth = width / scale;
		ctx.stroke();
	}
	const dot = (x: number, z: number, color: string, r: number) => {
		c.fillStyle = color;
		c.beginPath();
		c.arc(x, z, r / scale, 0, Math.PI * 2);
		c.fill();
	};
	if (!r && atlas.destination >= 0) {
		if (now - atlas.last > 900) {
			atlas.nav = navigate(p.x, p.z, atlas.destination);
			atlas.last = now;
		}
		path(atlas.nav, "#422a0b", full ? 7 : 12);
		path(atlas.nav, "#ffde77", full ? 4 : 7);
	}
	if (r) {
		path(r.line, "#022839", full ? 8 : 13, Math.max(0, (r.next - 1) * 10));
		path(r.line, routeColor, full ? 4 : 7, Math.max(0, (r.next - 1) * 10));
		if (r.hunt) {
			for (let i = r.next; i < r.path.length; i++) {
				const zone = r.zones[i];
				if (zone.spent) continue;
				const { x, z } = point(r.path, i, zone.lane),
					size = full ? 3.3 : 4;
				if (i === r.next) dot(x, z, "white", size + 3.5);
				dot(x, z, "#080d19", size + 1.1);
				dot(
					x,
					z,
					zone.hazard ? "#ff2142" : zone.repair ? "#40ff8c" : "#ffd429",
					size,
				);
			}
		} else if (!r.done && r.path[r.next])
			dot(...r.path[r.next], "white", full ? 5 : 7);
		r.bots.forEach((_, i) => {
			const b = rival(r, i);
			dot(b.x, b.z, r.hunt ? "#ff3854" : "#efa83a", full ? 3.5 : 5);
		});
	}
	if (full && !r && atlas.selected < events.length) {
		const route = events[atlas.selected].line;
		path(route, "#052937", 8);
		path(route, routeColor, 4);
		for (
			let i = 12;
			i < route.length - 10;
			i += Math.max(22, Math.round(80 / (6 * scale)))
		) {
			const [x, z] = route[i],
				[u, v] = route[i + 1];
			c.save();
			c.translate(x, z);
			c.rotate(Math.atan2(v - z, u - x));
			c.scale(1 / scale, 1 / scale);
			c.fillStyle = "#c9fbff";
			c.beginPath();
			c.moveTo(4, 0);
			c.lineTo(-3, -3);
			c.lineTo(-3, 3);
			c.fill();
			c.restore();
		}
	}
	if (!r || (full && !r.hunt)) {
		for (const [i, pos] of markerPoints.entries()) {
			if (full) marker(c, pos, i, scale, !r && i === atlas.selected);
			else
				dot(
					...pos,
					i >= events.length
						? garageColor
						: events[i].kind === "Manhunt"
							? huntColor
							: raceColor,
					7,
				);
		}
	}
	if (full)
		drawDistrictNames(c, scale, atlas.zoom, markerPoints, r?.hunt ?? false);
	c.save();
	c.translate(p.x, p.z);
	c.rotate(p.a);
	c.scale(1 / scale, 1 / scale);
	c.fillStyle = "#fbffff";
	c.strokeStyle = "#06111a";
	c.lineWidth = 2.2;
	const radius = full ? 10 : 17;
	c.beginPath();
	c.arc(0, 0, radius * 1.4, 0, Math.PI * 2);
	c.fillStyle = "#03202ed9";
	c.fill();
	c.strokeStyle = "#65efed";
	c.lineWidth = 2;
	c.stroke();
	c.fillStyle = "#fff";
	c.strokeStyle = "#06111a";
	c.beginPath();
	c.moveTo(0, -radius);
	c.lineTo(-radius * 0.64, radius * 0.74);
	c.lineTo(0, radius * 0.43);
	c.lineTo(radius * 0.64, radius * 0.74);
	c.closePath();
	c.stroke();
	c.fill();
	c.restore();
	c.restore();
	if (full) drawMapScale(c, width, height, scale);
}
