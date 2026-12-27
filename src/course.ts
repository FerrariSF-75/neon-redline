import { chassisShadow } from "./surfaceMaps";
import { drivers } from "./career";
import * as T from "three";
import { flat, box, car } from "./car";
import {
	barrierPenalty,
	events,
	guidance,
	point,
	rival,
	heatNames,
	bonus,
	rivals,
	type Race,
} from "./race";
import { centers, height, districts, district, nearest } from "./roads";
import { atlas, drawMap } from "./map";
import { forkDisplay } from "./forks";
import type { Driver } from "./drive";
import { save } from "./save";
export function course(city: T.Group) {
	const forks = forkDisplay(city);
	const gate = new T.Group(),
		m = flat("#00ffff");
	for (const s of [-1, 1]) box(gate, m, s * 15, 3, 0, 0.25, 7, 0.25);
	box(gate, m, 0, 6.5, 0, 30, 0.32, 0.32);
	city.add(gate);
	const paint = flat("#30f7f4");
	paint.side = T.DoubleSide;
	const shape = new T.BufferGeometry();
	shape.setAttribute(
		"position",
		new T.Float32BufferAttribute(
			[
				-1.2, 0, 0.9, 0, 0, -1, 0, 0, -0.27, -0.86, 0, 1.1, 1.2, 0, 0.9, 0.86,
				0, 1.1,
			],
			3,
		),
	);
	shape.setIndex([0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 4, 5]);
	const arrows = new T.InstancedMesh(shape, paint, 14),
		marker = new T.Object3D();
	arrows.frustumCulled = false;
	city.add(arrows);
	const rings = new T.InstancedMesh(
		new T.TorusGeometry(1.65, 0.21, 8, 24),
		flat("#ffffff"),
		128,
	);
	const fields = new T.InstancedMesh(
		new T.BoxGeometry(10, 3, 0.5),
		new T.MeshBasicMaterial({
			color: "#ff1835",
			transparent: true,
			opacity: 0.82,
		}),
		128,
	);
	const frames = new T.InstancedMesh(new T.BoxGeometry(), flat("#ffffff"), 384);
	const tint = new T.Color();
	const layers = [rings, fields, frames];
	for (const layer of layers) {
		layer.frustumCulled = false;
		layer.count = 0;
		city.add(layer);
	}
	let displayed: Race | null = null,
		lastGate = -1,
		hits = -1;
	function checkpoints(r: Race | null) {
		for (const layer of layers) layer.visible = !!r?.hunt && !r.done;
		if (
			!r?.hunt ||
			r.done ||
			(displayed === r && lastGate === r.next && hits === r.fieldHits)
		)
			return;
		displayed = r;
		lastGate = r.next;
		hits = r.fieldHits;
		for (const layer of layers) layer.count = 0;
		const matrix = new T.Matrix4();
		function framePart(x: number, y: number, w: number, h: number) {
			matrix
				.makeScale(w, h, 0.18)
				.setPosition(x, y, 0)
				.premultiply(marker.matrix);
			frames.setMatrixAt(frames.count, matrix);
			frames.setColorAt(frames.count++, tint);
		}
		for (let i = r.next; i < r.path.length; i++) {
			const zone = r.zones[i];
			// The closing ring shares the spawn point and can cover the camera.
			if (zone.spent || (r.next === 1 && i === r.path.length - 1)) continue;
			const pos = point(r.path, i, zone.lane);
			tint.set(zone.hazard ? "#ff2947" : zone.repair ? "#43ff94" : "#ffcb12");
			marker.position.set(pos.x, height(pos.x, pos.z) + 1.75, pos.z);
			marker.rotation.set(0, -pos.a, 0);
			marker.updateMatrix();
			const mesh = zone.hazard ? fields : rings;
			mesh.setMatrixAt(mesh.count, marker.matrix);
			if (!zone.hazard) rings.setColorAt(mesh.count, tint);
			mesh.count++;
			if (i === r.next) continue;
			const [x, z] = r.path[i],
				width = nearest(x, z).width + 1;
			marker.position.set(x, height(x, z), z);
			marker.rotation.set(0, -point(r.path, i - 0.5).a, 0);
			marker.updateMatrix();
			tint.multiplyScalar(0.65);
			framePart(-width, 3, 0.16, 6);
			framePart(width, 3, 0.16, 6);
			framePart(0, 6, width * 2, 0.16);
		}
		for (const layer of layers) {
			layer.instanceMatrix.needsUpdate = true;
			if (layer.instanceColor) layer.instanceColor.needsUpdate = true;
		}
	}
	const colors = [
		"#ff245d",
		"#f6a300",
		"#9b6bff",
		"#6ecaff",
		"#ff7623",
		"#4587bf",
	];
	const shadow = new T.Mesh(
		new T.PlaneGeometry(3.4, 5.8).rotateX(-Math.PI / 2),
		chassisShadow(),
	);
	shadow.position.y = 0.045;
	shadow.layers.set(1);
	const bots = colors.map((color, i) => {
		const b = car((i % 5) + 1);
		b.g.add(shadow.clone());
		b.paint.color.set(color);
		b.g.remove(b.glow, b.light);
		b.body.remove(b.glow, b.light);
		b.g.add(b.glow);
		const beacon = box(b.g, flat("#ff0033"), 0, 1.52, 0, 1.1, 0.13, 0.24);
		city.add(b.g);
		return { ...b, beacon };
	});
	const markers = [...events.map((e) => e.path[0]), ...centers].map(
		([x, z], i) =>
			box(
				city,
				flat(i >= 18 ? "#00ffd4" : i >= 16 ? "#ffb000" : "#ff2d78"),
				x,
				height(x, z) + 6,
				z,
				0.55,
				12,
				0.55,
			),
	);
	return (r: Race | null, p: Driver, now: number) => {
		drawMap(p, r, now);
		const region = district(p.x, p.z);
		const label = document.querySelector("aside");
		if (label) label.textContent = districts[region];
		for (const marker of markers)
			marker.visible =
				!r && Math.hypot(marker.position.x - p.x, marker.position.z - p.z) > 18;

		for (const b of bots) b.g.visible = false;
		r?.bots.forEach((driver, i) => {
			const b = bots[driver.identity < 0 ? i : driver.identity % 5];
			b.g.visible = true;
			const pos = rival(r, i);
			b.g.position.set(pos.x, height(pos.x, pos.z), pos.z);
			const body = r.bots[i].body;
			b.fit(body.parts, 0, driver.s * 6);
			const grade =
				height(pos.x + Math.sin(pos.a), pos.z - Math.cos(pos.a)) -
				b.g.position.y;
			b.g.rotation.set(grade, -pos.a, 0, "YXZ");
			b.glow.color.set(body.boost ? 0x00e5ff : 0xff0033);
			b.glow.intensity = body.boost ? 7 : 0;
			b.beacon.visible = !!r?.hunt;
			b.paint.color.set(
				r?.hunt
					? "#242838"
					: driver.identity >= 0
						? drivers[driver.identity][1]
						: colors[i],
			);
			(b.beacon.material as T.MeshBasicMaterial).color.set(
				save.reduced || Math.sin(now * 0.012 + i) > 0 ? "#ff1744" : "#00dfff",
			);
		});
		gate.visible = !!r && !r.done;
		checkpoints(r);
		arrows.count = 0;
		const nav = r && !r.done ? guidance(r, p) : null;
		const route = r
			? nav
				? r.line
				: undefined
			: atlas.destination >= 0
				? atlas.nav
				: undefined;
		forks(
			route,
			nav?.index ?? 0,
			[p.x, p.z],
			!!r?.hunt,
			save.reduced ? 0 : now,
			r ? undefined : p.a - p.slip,
		);
		if (!r || !nav) return;
		if (!nav.missed)
			for (
				let i = nav.index + 2 - (nav.index % 2);
				i < r.line.length && arrows.count < 14;
				i += 2
			) {
				const { x, z, a } = point(r.line, i);
				marker.position.set(x, height(x, z) + 0.095, z);
				marker.rotation.set(
					height(x + Math.sin(a), z - Math.cos(a)) - height(x, z),
					-a,
					0,
					"YXZ",
				);
				marker.updateMatrix();
				arrows.setMatrixAt(arrows.count++, marker.matrix);
			}
		arrows.instanceMatrix.needsUpdate = true;
		const [x, z] = r.path[r.next],
			a = point(r.path, r.next - 0.5).a;
		gate.position.set(x, height(x, z), z);
		gate.scale.x = (nearest(x, z).width + 1) / 15;
		gate.rotation.y = -a;
		const zone = r.zones[r.next];
		m.color.set(
			!r.hunt
				? "#00ffff"
				: zone.hazard
					? "#ff203d"
					: zone.repair
						? "#46ff85"
						: "#ffc900",
		);
		const penalty = document.getElementById("curbWarning");
		if (penalty) penalty.hidden = r.curb.notice <= 0;
		const warning = document.getElementById("fieldWarning");
		if (warning) {
			warning.hidden = r.warning <= 0 && !r.radio;
			warning.textContent =
				r.warning <= 0
					? "Interceptor · " +
						((r.bots.at(-1)?.reserve ?? 0) > 0 ? "Right" : "Left")
					: "RED FIELD HIT　−" +
						(7 + r.heat) +
						" HP　−15 N₂O　+" +
						barrierPenalty +
						"% CAPTURE";
		}
		const info = document.getElementById("info");
		if (info) {
			const dir = nav.angle;
			const arrow =
				Math.cos(dir) < -0.4
					? "↶"
					: Math.sin(dir) > 0.2
						? "↗"
						: Math.sin(dir) < -0.2
							? "↖"
							: "↑";
			const timer =
				(r.limit && !r.daily ? Math.max(0, r.limit - r.time) : r.time).toFixed(
					r.daily ? 2 : 1,
				) + "s";
			const goal = r.hunt
				? zone.hazard
					? "Avoid red field"
					: zone.repair
						? "Repair ring"
						: "Collect ring"
				: r.kind === "Drift"
					? Math.floor(r.score) + " / " + r.quota + " pts"
					: r.bots.length
						? r.rank +
							"/" +
							(r.bots.length + 1) +
							" · " +
							r.bots
								.map((o, j) =>
									o.identity < 0 ? rivals[j] : drivers[o.identity][0],
								)
								.join(" / ")
						: r.kind;
			info.textContent =
				r.time < 0
					? String(Math.ceil(-r.time))
					: (nav.missed ? "RETURN TO GATE" : goal) +
						"　" +
						timer +
						(r.curb.penalty ? ` (+${r.curb.penalty}s)` : "") +
						"　" +
						arrow +
						" " +
						Math.round(Math.hypot(p.x - x, p.z - z)) +
						" m　" +
						(r.next + "/" + (r.path.length - 1));
		}
		const hud = document.getElementById("hunt");
		if (hud)
			hud.textContent =
				"VANTA SECURITY　 //　 0" +
				r.heat +
				" " +
				heatNames[r.heat - 1] +
				"　 •　 " +
				(r.capture > 75 ? "CRITICAL " : "") +
				"CAPTURE " +
				Math.floor(r.capture) +
				"%　 /　 " +
				r.tokens +
				" of " +
				r.required +
				" rings　 /　 " +
				r.unbanked +
				" CR pending　 ×" +
				bonus[r.heat - 1] +
				"　 " +
				(r.boxed ? "BOXED IN" : r.pressure > 1 ? "SURGE" : "");
	};
}
