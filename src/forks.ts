import * as T from "three";
import { dist, edges, height, nodes, type Point } from "./roads";

// Routed lines retain the road graph's original sample objects, including
// intermediate intersections on long streets and reversed navigation legs.
const branches = new Map(
	nodes.map((node, id) => [
		node,
		edges
			.filter((e) => e.a === id || e.b === id)
			.map((e) => ({
				width: e.width,
				path: e.a === id ? e.path : [...e.path].reverse(),
			})),
	]),
);

const heading = (a: Point, b: Point) => Math.atan2(b[0] - a[0], a[1] - b[1]);

export function forkGuides(line: Point[], loop = false, startHeading?: number) {
	const guides = [];
	for (let i = startHeading === undefined ? 1 : 0; i < line.length; i++) {
		const origin = line[i],
			exits = branches.get(origin);
		if (!exits || exits.length < 3) continue;
		const after = line[i + 1] ?? (loop ? line[1] : undefined);
		const entry = exits.find((e) => e.path[1] === line[i - 1]);
		const chosen = exits.find((e) => e.path[1] === after);
		if (!chosen) continue;
		// GPS can start directly on a garage intersection, with no incoming leg.
		const incoming = entry
			? heading(entry.path[4], origin)
			: i === 0
				? startHeading
				: undefined;
		if (incoming === undefined) continue;
		const kept = entry ? [entry, chosen] : [chosen];
		const outgoing = heading(origin, chosen.path[4]);
		const turn = Math.atan2(
			Math.sin(outgoing - incoming),
			Math.cos(outgoing - incoming),
		);
		const barriers = [];
		for (const exit of exits) {
			if (exit === entry || exit === chosen) continue;
			// Move the wall past the painted split, especially on shallow Y forks.
			for (let k = 3; k < exit.path.length - 1; k++) {
				const center = exit.path[k];
				const a = heading(exit.path[k - 1], exit.path[k + 1]);
				const dx = Math.cos(a) * exit.width,
					dz = Math.sin(a) * exit.width;
				const clear = kept.every((road) =>
					road.path.every((p) => {
						const x = p[0] - center[0],
							z = p[1] - center[1];
						const t = T.MathUtils.clamp(
							(x * dx + z * dz) / exit.width ** 2,
							-1,
							1,
						);
						return Math.hypot(x - t * dx, z - t * dz) > road.width + 1;
					}),
				);
				if (!clear) continue;

				barriers.push({ center, dx, dz, exit: exit.path[1] });
				break;
			}
		}
		guides.push({ index: i, origin, turn, open: chosen.path[3], barriers });
	}
	return guides;
}

function ribbon() {
	const canvas = document.createElement("canvas");
	canvas.width = 1024;
	canvas.height = 192;
	const c = canvas.getContext("2d");
	if (!c) throw Error("Missing canvas context");
	const fill = c.createLinearGradient(0, 0, 0, 192);
	fill.addColorStop(0, "#17f7ff99");
	fill.addColorStop(0.2, "#0964ac9c");
	fill.addColorStop(0.74, "#142455a6");
	fill.addColorStop(1, "#208fff9e");
	c.fillStyle = fill;
	c.fillRect(0, 0, 1024, 192);
	c.fillStyle = "#91ffff";
	for (const y of [0, 186]) c.fillRect(0, y, 1024, 6);
	for (let y = 10; y < 184; y += 8) c.fillRect(0, y, 1024, 1);
	c.shadowColor = "#18ffff";
	c.shadowBlur = 13;
	c.fillStyle = "#eeffff";
	for (let x = 0; x < 1024; x += 128) {
		c.beginPath();
		c.moveTo(x + 7, 31);
		c.lineTo(x + 60, 31);
		c.lineTo(x + 119, 96);
		c.lineTo(x + 60, 161);
		c.lineTo(x + 7, 161);
		c.lineTo(x + 66, 96);
		c.fill();
	}
	const texture = new T.CanvasTexture(canvas);
	texture.colorSpace = T.SRGBColorSpace;
	texture.wrapS = T.RepeatWrapping;
	texture.anisotropy = 4;
	return texture;
}

function turnIcon(sign: number) {
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = 192;
	const c = canvas.getContext("2d");
	if (!c) throw Error("Missing canvas context");
	c.translate(96, 96);
	c.scale(sign || 1, 1);
	c.lineCap = c.lineJoin = "round";
	c.beginPath();
	if (sign) {
		c.moveTo(-36, 64);
		c.lineTo(-36, -8);
		c.quadraticCurveTo(-36, -38, -6, -38);
		c.lineTo(61, -38);
		c.moveTo(28, -72);
		c.lineTo(62, -38);
		c.lineTo(28, -4);
	} else {
		c.moveTo(0, 64);
		c.lineTo(0, -60);
		c.moveTo(-43, -16);
		c.lineTo(0, -60);
		c.lineTo(43, -16);
	}
	c.strokeStyle = "#00263b";
	c.lineWidth = 38;
	c.stroke();
	c.strokeStyle = "#6fffff";
	c.lineWidth = 24;
	c.stroke();
	c.strokeStyle = "#ffffff";
	c.lineWidth = 9;
	c.stroke();
	const texture = new T.CanvasTexture(canvas);
	texture.colorSpace = T.SRGBColorSpace;
	return texture;
}

export function forkDisplay(city: T.Group) {
	const texture = ribbon();
	const material = new T.MeshBasicMaterial({
		map: texture,
		transparent: true,
		side: T.DoubleSide,
		depthWrite: false,
		fog: false,
	});
	material.forceSinglePass = true;
	const count = Math.max(
		...Array.from(branches.values(), (exits) => exits.length),
	);
	const walls = Array.from({ length: count }, () => {
		const mesh = new T.Mesh(new T.PlaneGeometry(1, 1, 8), material);
		mesh.visible = false;
		mesh.layers.set(1);
		city.add(mesh);
		return mesh;
	});
	const icons = [-1, 0, 1].map(turnIcon);
	const arrow = new T.Sprite(
		new T.SpriteMaterial({
			map: icons[1],
			transparent: true,
			depthWrite: false,
			fog: false,
		}),
	);
	arrow.visible = false;
	arrow.layers.set(1);
	city.add(arrow);
	let previous: Point[] | undefined,
		guides: ReturnType<typeof forkGuides> = [];
	let active: (typeof guides)[number] | undefined;
	return (
		line: Point[] | undefined,
		index: number,
		position: Point,
		loop: boolean,
		now: number,
		startHeading?: number,
	) => {
		if (previous !== line) {
			previous = line;
			guides = line ? forkGuides(line, loop, startHeading) : [];
		}
		const next = guides.find(
			(g) => g.index >= index - 1 && g.index - index < 42,
		);
		const distance = next ? dist(position, next.origin) : Infinity;
		const guide = distance < 220 ? next : undefined;
		if (guide !== active) {
			active = guide;
			arrow.visible = !!guide;
			walls.forEach((wall, j) => {
				const barrier = guide?.barriers[j];
				wall.visible = !!barrier;
				if (!barrier) return;
				const {
					center: [u, v],
					dx,
					dz,
				} = barrier;
				const { position } = wall.geometry.attributes;
				for (let n = 0; n < position.count; n++) {
					const t = (2 * (n % 9)) / 8 - 1;
					const x = u + t * dx,
						z = v + t * dz;
					position.setXYZ(n, x, height(x, z) + (n < 9 ? 3.45 : 0.12), z);
				}
				position.needsUpdate = true;
				wall.geometry.computeBoundingSphere();
			});
			if (guide) {
				const [x, z] = guide.open;
				arrow.position.set(x, height(x, z) + 5, z);
				arrow.material.map =
					icons[Math.abs(guide.turn) < 0.34 ? 1 : guide.turn > 0 ? 2 : 0];
			}
		}
		if (!guide) return;
		// A side road can show the back of a ribbon. Project its tangent and
		// the open exit onto the same screen axis so both sides point inward.
		guide.barriers.forEach(({ center: [x, z], dx, dz }, j) => {
			const vx = x - position[0],
				vz = z - position[1];
			const tangent = vx * dz - vz * dx;
			const target = vx * (guide.open[1] - z) - vz * (guide.open[0] - x);
			const sign = tangent * target >= 0 ? 1 : -1;
			const uv = walls[j].geometry.attributes.uv;
			if (uv.getX(0) === -0.5 * sign) return;
			for (let n = 0; n < uv.count; n++) uv.setX(n, sign * ((n % 9) / 8 - 0.5));
			uv.needsUpdate = true;
		});
		texture.offset.x = -(now * 0.00025) % 1;
		material.opacity = 1 - T.MathUtils.smoothstep(distance, 155, 220);
		arrow.material.opacity = material.opacity;
		arrow.scale.setScalar(Math.max(4.4, distance * 0.061));
	};
}
