import * as T from "three";
import { flat, box, car } from "./car";
import {
	events,
	point,
	rival,
	heatNames,
	bonus,
	rivals,
	type Race,
} from "./race";
import { centers, height, districts, district, route } from "./roads";
import { drawMap } from "./map";
import type { Driver } from "./drive";
import { save } from "./save";
export function course(city: T.Group) {
	const gate = new T.Group(),
		m = flat("#00ffff");
	for (const s of [-1, 1]) box(gate, m, s * 15, 3, 0, 0.25, 7, 0.25);
	box(gate, m, 0, 6.5, 0, 30, 0.32, 0.32);
	city.add(gate);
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
	const bots = colors.map((color) => {
		const b = car();
		b.paint.color.set(color);
		b.g.remove(b.glow, b.light);
		b.body.remove(b.glow, b.light);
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
	const traffic = centers.map((_, i) =>
		route([i * 5, i * 5 + 1, i * 5 + 2, i * 5 + 3, i * 5]),
	);
	return (r: Race | null, p: Driver, now: number) => {
		drawMap(p, r, now);
		const region = district(p.x, p.z);
		const label = document.querySelector("aside");
		if (label) label.textContent = districts[region];
		for (const marker of markers)
			marker.visible =
				!r && Math.hypot(marker.position.x - p.x, marker.position.z - p.z) > 18;
		const local = traffic[region];
		bots.forEach((b, i) => {
			b.g.visible = r ? !!r.bots[i] : true;
			if (!b.g.visible) return;
			const pos = r
				? rival(r, i)
				: point(
						local,
						(now * 0.003 + (i * local.length) / 5) % (local.length - 1),
						-6,
					);
			b.g.position.set(pos.x, height(pos.x, pos.z), pos.z);
			b.g.rotation.y = -pos.a;
			b.beacon.visible = !!r?.hunt;
			b.paint.color.set(r?.hunt ? "#242838" : colors[i]);
			(b.beacon.material as T.MeshBasicMaterial).color.set(
				save.reduced || Math.sin(now * 0.012 + i) > 0 ? "#ff1744" : "#00dfff",
			);
		});
		gate.visible = !!r && !r.done;
		token.visible = barrier.visible = false;
		if (!r || r.done) return;
		const [x, z] = r.path[r.next],
			a = point(r.path, r.next - 0.5).a;
		gate.position.set(x, height(x, z), z);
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
			const dir = Math.atan2(x - p.x, p.z - z) - p.a;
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
							rivals[0] +
							" / " +
							rivals[1] +
							" / " +
							rivals[2]
						: r.kind;
			info.textContent =
				r.time < 0
					? String(Math.ceil(-r.time))
					: goal +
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
