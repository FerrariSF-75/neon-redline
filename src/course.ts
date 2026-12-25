import * as T from "three";
import { flat, box, car } from "./car";
import { events, rival, type Race } from "./race";
import type { Driver } from "./drive";
export function course(city: T.Group) {
	const gate = new T.Group(),
		m = flat("#00ffed");
	for (const s of [-1, 1]) box(gate, m, s * 14, 3, 0, 0.28, 6, 0.28);
	box(gate, m, 0, 6, 0, 28, 0.38, 0.3);
	city.add(gate);
	const drones = flat("#ff1449"),
		drone = new T.Group();
	box(drone, drones, 0, 2, 0, 4, 0.4, 1);
	box(
		drone,
		new T.MeshBasicMaterial({
			color: 0xff0044,
			transparent: true,
			opacity: 0.35,
		}),
		0,
		1,
		0,
		4,
		2,
		1,
	);
	city.add(drone);
	const bots = ["#ff0055", "#ffb000", "#9141ff"].map((color) => {
		const b = car();
		b.paint.color.set(color);
		b.g.remove(b.glow, b.light);
		city.add(b.g);
		return b.g;
	});
	const beacons = events.map((e) =>
		box(city, flat("#ff2d78"), e.path[0][0], 5, e.path[0][1], 0.55, 10, 0.55),
	);
	return (r: Race | null, p: Driver) => {
		beacons.forEach((b) => {
			b.visible = !r;
		});
		gate.visible = !!r && !r.done;
		drone.visible = r?.id === 3 && !r.done;
		bots.forEach((b, i) => {
			b.visible = !!r?.speeds[i];
			if (r && b.visible) {
				const a = rival(r, i);
				b.position.set(a.x, 0, a.z);
				b.rotation.y = -a.a;
			}
		});
		const map = document.querySelector<HTMLCanvasElement>("#map"),
			c = map?.getContext("2d");
		if (c && map) {
			c.resetTransform();
			c.clearRect(0, 0, 220, 220);
			c.translate(110, 110);
			c.rotate(-p.a);
			c.scale(0.38, 0.38);
			c.translate(-p.x, -p.z);
			c.strokeStyle = "#515973";
			c.lineWidth = 22;
			c.beginPath();
			for (let i = -480; i <= 480; i += 120) {
				c.moveTo(i, -495);
				c.lineTo(i, 495);
				c.moveTo(-495, i);
				c.lineTo(495, i);
			}
			c.stroke();
			if (r) {
				c.strokeStyle = "#00e5ff";
				c.lineWidth = 7;
				c.beginPath();
				for (const [x, z] of r.path.slice(r.next - 1)) c.lineTo(x, z);
				c.stroke();
			} else {
				c.fillStyle = "#ff2d78";
				for (const {
					path: [[x, z]],
				} of events)
					c.fillRect(x - 10, z - 10, 20, 20);
			}
			c.resetTransform();
			c.fillStyle = "white";
			c.beginPath();
			c.moveTo(110, 98);
			c.lineTo(102, 120);
			c.lineTo(118, 120);
			c.fill();
		}
		if (!r || r.done) return;
		const [x, z] = r.path[r.next];
		gate.position.set(x, 0, z);
		gate.rotation.y = x === r.path[r.next - 1][0] ? 0 : Math.PI / 2;
		m.color.set(r.id === 3 ? "#ff2868" : "#00ffed");
		drone.position.set(x + 9 * Math.sin(r.time * 2), 0, z + 41);
		const info = document.getElementById("info");
		if (info) {
			const next = r.path[r.next + 1],
				dir = next ? Math.atan2(next[0] - x, z - next[1]) - p.a : 0;
			info.textContent =
				r.time < 0
					? String(Math.ceil(-r.time))
					: [
							r.name,
							r.limit
								? (r.limit - r.time).toFixed(1) + " S"
								: r.rank + "/4　" + r.time.toFixed(2) + " S",
							r.next +
								"/" +
								(r.path.length - 1) +
								"　" +
								Math.round(Math.hypot(x - p.x, z - p.z)) +
								" M",
							next
								? Math.sin(dir) > 0.5
									? "↱ RIGHT"
									: Math.sin(dir) < -0.5
										? "↰ LEFT"
										: "↑"
								: "FINISH",
						].join("　");
		}
	};
}
