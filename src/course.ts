import { drivers } from "./career";
import * as T from "three";
import { flat, box, car } from "./car";
import {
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
import { drawMap } from "./map";
import type { Driver } from "./drive";
import { save } from "./save";
export function course(city: T.Group) {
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
	const token = new T.Mesh(
			new T.TorusGeometry(1.65, 0.21, 8, 24),
			flat("#00ffac"),
		),
		barrier = box(
			city,
			new T.MeshBasicMaterial({
				color: "#ff2244",
				transparent: true,
				opacity: 0.72,
			}),
			0,
			0,
			0,
			10,
			3,
			0.5,
		);
	city.add(token);
	const colors = ["#ff245d", "#f6a300", "#9b6bff", "#6ecaff", "#ff7623"];
	const bots = colors.map((color, i) => {
		const b = car(i + 1);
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
			b.deform(body.frontDent, body.rearDent, body.leftDent, body.rightDent);
			b.g.rotation.y = -pos.a;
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
		token.visible = barrier.visible = false;
		arrows.count = 0;
		if (!r || r.done) return;
		const nav = guidance(r, p);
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
		if (r.hunt) {
			const obj = zone.hazard ? barrier : token,
				pos = point(r.path, r.next, zone.lane);
			obj.visible = true;
			obj.position.set(pos.x, height(pos.x, pos.z) + 1.8, pos.z);
			obj.rotation.y = -pos.a;
			token.material.color.copy(m.color);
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
				(r.limit ? Math.max(0, r.limit - r.time) : r.time).toFixed(1) + "s";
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
						"　" +
						arrow +
						" " +
						Math.round(Math.hypot(p.x - x, p.z - z)) +
						" m　" +
						(r.hunt ? "" : r.next + "/" + (r.path.length - 1));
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
				(r.pressure > 1 ? "SURGE" : "");
	};
}
