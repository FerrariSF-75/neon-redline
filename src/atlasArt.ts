import { reservedLot } from "./districtScenery";
import {
	centers,
	district,
	districts,
	nearest,
	height,
	type Point,
} from "./roads";
import { harborWater, landmarkSites } from "./cityLayout";

const terrainTints = [
	"#635580",
	"#415b7e",
	"#72584f",
	"#306c70",
	"#715472",
	"#5b496e",
];
const districtInks = [
	"#c9b6ec",
	"#9dcaec",
	"#e9bba0",
	"#a0dfd4",
	"#e0b6d3",
	"#d1b7dc",
];
let contours: Path2D | undefined;
let water: Path2D | undefined;

// Sample the drivable terrain's own elevation field for five-metre contours.
function contourLines() {
	if (contours) return contours;
	const lines = new Path2D(),
		step = 40,
		limit = 2720;
	for (let z = -limit; z < limit; z += step)
		for (let x = -limit; x < limit; x += step) {
			const corners: Point[] = [
				[x, z],
				[x + step, z],
				[x + step, z + step],
				[x, z + step],
			];
			const levels = corners.map(([u, v]) => height(u, v));
			const max = Math.max(...levels);
			for (let h = 5 * Math.ceil(Math.min(...levels) / 5); h < max; h += 5) {
				let start: Point | undefined;
				for (let i = 0; i < 4; i++) {
					const j = (i + 1) % 4;
					if (levels[i] < h === levels[j] < h) continue;
					const t = (h - levels[i]) / (levels[j] - levels[i]);
					const p: Point = [
						corners[i][0] + t * (corners[j][0] - corners[i][0]),
						corners[i][1] + t * (corners[j][1] - corners[i][1]),
					];
					if (start) {
						lines.moveTo(...start);
						lines.lineTo(...p);
						start = undefined;
					} else start = p;
				}
			}
		}
	contours = lines;
	return contours;
}

// Trace occupied and paved street-front parcels using the same lot grid as the scenery.
let parcels: Path2D | undefined;
function streetFronts() {
	if (parcels) return parcels;
	const plots = new Path2D();
	for (let x = -2025; x <= 1875; x += 50)
		for (let z = -1775; z <= 1575; z += 50) {
			const gap = nearest(x, z).clearance,
				region = district(x, z);
			if (
				gap < 32 ||
				gap > 115 ||
				reservedLot(x, z) ||
				(region === 3 && x < -1300)
			)
				continue;
			const side = [28, 30, 38, 31, 34, 36][region];
			plots.rect(x - side / 2, z - side / 2, side, side);
		}
	parcels = plots;
	return parcels;
}

export function drawAtlasBase(c: CanvasRenderingContext2D, scale: number) {
	for (const [i, [x, z]] of centers.entries()) {
		const shade = c.createRadialGradient(x, z, 40, x, z, 1150);
		shade.addColorStop(0, terrainTints[i] + "55");
		shade.addColorStop(1, terrainTints[i] + "00");
		c.fillStyle = shade;
		c.fillRect(x - 1150, z - 1150, 2300, 2300);
	}
	c.fillStyle = "#8497a61e";
	c.fill(streetFronts());
	c.strokeStyle = "#8ca2ab20";
	c.lineWidth = 0.75 / scale;
	c.stroke(contourLines());
	if (!water) {
		water = new Path2D();
		for (const [x, z] of harborWater) water.lineTo(x, z);
		water.closePath();
	}
	c.fillStyle = "#0b2836";
	c.fill(water);
	c.strokeStyle = "#5892a2";
	c.lineWidth = 1 / scale;
	c.stroke(water);
}

export function drawDistrictNames(
	c: CanvasRenderingContext2D,
	scale: number,
	zoom: number,
	markers: Point[],
	hunt: boolean,
) {
	const taken: { x: number; z: number; w: number; h: number }[] = [];
	const anchorOffsets: Point[] = [
		[0, -325],
		[0, 245],
		[-210, -255],
		[-110, 225],
		[50, 315],
		[70, -245],
	];
	const fontSize = Math.max(10, Math.min(15, 10 + scale * 10));
	c.save();
	c.textAlign = "center";
	c.textBaseline = "middle";
	c.lineJoin = "round";
	// Labels may shift around their anchors to keep the selectable markers clear.
	for (const [i, [x, z]] of centers.entries()) {
		const name = districts[i].toUpperCase();
		c.font = "700 " + fontSize / scale + 'px "Barlow Condensed", sans-serif';
		const width = c.measureText(name).width,
			h = fontSize / scale;
		const ax = x + anchorOffsets[i][0],
			az = z + anchorOffsets[i][1];
		const free = (u: number, v: number) =>
			!markers.some(
				([mx, mz]) =>
					Math.abs(mx - u) < width / 2 + 10 / scale &&
					Math.abs(mz - v) < h / 2 + 9 / scale,
			) &&
			!taken.some(
				(box) =>
					Math.abs(box.x - u) < (width + box.w) / 2 + 5 / scale &&
					Math.abs(box.z - v) < (h + box.h) / 2 + 4 / scale,
			);
		const offsets: Point[] = [
			[0, 0],
			[0, -1],
			[0, 1],
			[-0.65, 0],
			[0.65, 0],
			[0, -2],
			[0, 2],
			[0, 3],
		];
		const pos = offsets
			.map(([dx, dy]): Point => [ax + dx * width, az + dy * 1.22 * h])
			.find(([u, v]) => free(u, v));
		if (!pos) continue;
		taken.push({ x: pos[0], z: pos[1], w: width, h });
		c.lineWidth = 4 / scale;
		c.strokeStyle = "#111721";
		c.strokeText(name, ...pos);
		c.fillStyle = hunt ? "#a9b7c0" : districtInks[i];
		c.fillText(name, ...pos);
	}
	if ((zoom > 1.32 || scale > 0.14) && !hunt) {
		c.textAlign = "left";
		c.font = "bold " + 11 / scale + 'px "Barlow Condensed", sans-serif';
		for (const {
			name,
			point: [x, z],
		} of landmarkSites) {
			const tx = x + 8 / scale,
				tz = z,
				width = c.measureText(name).width;
			if (
				taken.some(
					(p) =>
						Math.abs(p.x - (tx + width / 2)) < (p.w + width) / 2 &&
						Math.abs(p.z - tz) < p.h / 2 + 6 / scale,
				)
			)
				continue;
			if (
				markers.some(
					([u, v]) =>
						u > tx - 10 / scale &&
						u < tx + width + 6 / scale &&
						Math.abs(v - tz) < 11 / scale,
				)
			)
				continue;
			c.strokeStyle = "#141c26";
			c.lineWidth = 3 / scale;
			c.strokeText(name, tx, tz);
			c.fillStyle = "#b4bfc7";
			c.fillText(name, tx, tz);
			c.beginPath();
			c.moveTo(x, z - 3 / scale);
			c.lineTo(x + 3 / scale, z);
			c.lineTo(x, z + 3 / scale);
			c.lineTo(x - 3 / scale, z);
			c.closePath();
			c.fill();
		}
	}
	c.restore();
}

export function drawMapScale(
	c: CanvasRenderingContext2D,
	width: number,
	height: number,
	scale: number,
) {
	const meters =
		[50, 100, 250, 500, 1000]
			.filter((m) => m * scale < Math.min(90, width * 0.18))
			.at(-1) ?? 25;
	const x = 18,
		y = height - 17,
		length = meters * scale;
	c.save();
	c.font = '700 11px "Barlow Condensed", sans-serif';
	c.fillStyle = "#cedae4";
	c.textAlign = "left";
	c.fillText(meters >= 1000 ? "1 KM" : meters + " M", x, y - 6);
	c.beginPath();
	c.moveTo(x, y - 3);
	c.lineTo(x, y);
	c.lineTo(x + length, y);
	c.lineTo(x + length, y - 3);
	c.strokeStyle = "#adc3ce";
	c.lineWidth = 1.15;
	c.stroke();
	c.restore();
}
