import * as T from "three";

// Dimensions in metres. Local -Z is the front. The four glass stations
// locate the windshield base, roof ends and rear glass base along the car.
export const models = [
	{
		name: "sedan",
		length: 4.68,
		width: 1.84,
		roof: 1.47,
		belt: 1.01,
		axle: 1.4,
		radius: 0.325,
		glass: [-1.29, -0.49, 0.82, 1.65],
	},
	{
		name: "hatch",
		length: 4.04,
		width: 1.76,
		roof: 1.52,
		belt: 1.04,
		axle: 1.26,
		radius: 0.31,
		glass: [-1.2, -0.45, 1.33, 1.87],
	},
	{
		name: "estate",
		length: 4.81,
		width: 1.87,
		roof: 1.54,
		belt: 1.02,
		axle: 1.43,
		radius: 0.33,
		glass: [-1.37, -0.63, 1.89, 2.28],
	},
	{
		name: "suv",
		length: 4.73,
		width: 1.97,
		roof: 1.77,
		belt: 1.18,
		axle: 1.42,
		radius: 0.38,
		glass: [-1.26, -0.56, 1.75, 2.22],
	},
	{
		name: "van",
		length: 4.94,
		width: 1.99,
		roof: 2.14,
		belt: 1.19,
		axle: 1.55,
		radius: 0.35,
		glass: [-1.84, -1.14, 2.24, 2.39],
	},
];
export type Model = (typeof models)[number];
type P = [number, number, number];
const rubber = 0x17191e,
	trim = 0x30333c,
	silver = 0xc3c8cb,
	glass = 0x1b2d40;

// Bake each group of fixed surfaces once, then instance it across the city.
class Surface {
	positions: number[] = [];
	colors: number[] = [];
	quad(a: P, b: P, c: P, d: P, color = 0xffffff) {
		const rgb = new T.Color(color);
		for (const v of [a, b, c, a, c, d]) {
			this.positions.push(...v);
			const shade = color === glass ? (v === a || v === b ? 0.24 : 2.15) : 1;
			this.colors.push(rgb.r * shade, rgb.g * shade, rgb.b * shade);
		}
	}
	box(
		x: number,
		y: number,
		z: number,
		w: number,
		h: number,
		l: number,
		color = 0xffffff,
	) {
		const pt = (i: number): P => [
			x + (i & 1 ? w : -w) * 0.5,
			y + (i & 2 ? h : -h) * 0.5,
			z + (i & 4 ? l : -l) * 0.5,
		];
		for (const [a, b, c, d] of [
			[0, 2, 3, 1],
			[4, 5, 7, 6],
			[0, 4, 6, 2],
			[1, 3, 7, 5],
			[2, 6, 7, 3],
			[0, 1, 5, 4],
		])
			this.quad(pt(a), pt(b), pt(c), pt(d), color);
	}
	build() {
		const g = new T.BufferGeometry();
		g.setAttribute("position", new T.Float32BufferAttribute(this.positions, 3));
		g.setAttribute("color", new T.Float32BufferAttribute(this.colors, 3));
		g.computeVertexNormals();
		return g;
	}
}

export function shell(m: Model) {
	const paint = new Surface(),
		detail = new Surface();
	const { name, belt, roof, axle, radius } = m;
	const van = name === "van",
		rails = name === "suv" || name === "estate";
	const w = m.width / 2,
		l = m.length / 2;
	const [base, a, b, end] = m.glass;
	const inset = van ? 0.055 : 0.15,
		sill = 0.22 + (radius - 0.31);
	const top = roof - 0.075;
	const shoulder = (z: number) =>
		belt - Math.max(0, base - z) * 0.095 - Math.max(0, z - end) * 0.045;
	const width = (z: number) =>
		w - 0.123 * Math.max(0, 1 - (l - Math.abs(z)) / 0.25) ** 2;
	const corner = radius + 0.057;
	const zs = [-l, -l + 0.12, -l + 0.25, base, end, l - 0.25, l - 0.12, l];
	for (const center of [-axle, axle]) {
		for (let i = 0; i <= 10; i++)
			zs.push(center + corner * Math.cos((i * Math.PI) / 10));
	}
	const stations = [...new Set(zs)].sort((x, y) => x - y);
	function arch(z: number) {
		const delta = Math.abs(Math.abs(z) - axle);
		return delta <= corner + 0.00001
			? radius + Math.sqrt(Math.max(0, corner * corner - delta * delta))
			: sill;
	}
	for (let j = 1; j < stations.length; j++) {
		const z = stations[j - 1],
			q = stations[j];
		for (const s of [-1, 1]) {
			function profile(t: number): P[] {
				const x = s * width(t),
					h = shoulder(t);
				return [
					[x * 0.965, arch(t), t],
					[x, h - 0.103, t],
					[x * 0.97, h - 0.038, t],
					[x * 0.91, h, t],
					[0, h + 0.023 * Math.min(1, (l - Math.abs(t)) * 5), t],
				];
			}
			const left = profile(z),
				right = profile(q);
			for (let i = 0; i < 4; i++)
				paint.quad(left[i], left[i + 1], right[i + 1], right[i]);
			const x = s * width(z),
				y = s * width(q);
			detail.quad(
				left[0],
				[x * 0.72, arch(z), z],
				[y * 0.72, arch(q), q],
				right[0],
				rubber,
			);
		}
	}
	detail.box(0, 0.42, 0, m.width * 0.7, 0.4, m.length - 0.19, rubber);
	// Glazed cabin narrows towards the roof. Pillars share its exact slopes.
	for (const s of [-1, 1]) {
		const low = s * w * 0.91,
			high = s * (w - inset - 0.07);
		const panel = (
			surface: Surface,
			start: number,
			finish: number,
			upperStart: number,
			upperEnd: number,
			tint = 0xffffff,
		) => {
			surface.quad(
				[low, belt, start],
				[low, belt, finish],
				[high, top, upperEnd],
				[high, top, upperStart],
				tint,
			);
		};
		const post = van ? -0.32 : 0.18;
		panel(paint, base, base + 0.094, a, a + 0.075);
		panel(detail, base + 0.094, post - 0.062, a + 0.075, post - 0.08, glass);
		if (van) {
			// Recessed cargo panel and runner for a sliding door.
			const panelX = (h: number) => low + (high - low) * h + s * 0.006;
			for (const h of [0.12, 0.86])
				detail.quad(
					[panelX(h), belt + (top - belt) * h, -0.14],
					[panelX(h), belt + (top - belt) * h, 2.04],
					[panelX(h + 0.018), belt + (top - belt) * (h + 0.018), 2.04],
					[panelX(h + 0.018), belt + (top - belt) * (h + 0.018), -0.14],
					0x81838a,
				);
			detail.box(s * w, belt - 0.22, 1.43, 0.026, 0.047, 1.53, trim);
			panel(paint, post - 0.062, end, post - 0.08, b);
			detail.box(
				low * 1.012,
				(belt + top) / 2,
				post,
				0.018,
				top - belt,
				0.05,
				trim,
			);
		} else {
			const quarter = rails ? 1.26 : end - 0.18;
			const rear = rails ? 1.13 : b - 0.13;
			panel(
				detail,
				post - 0.062,
				post + 0.055,
				post - 0.08,
				post + 0.045,
				rubber,
			);
			panel(detail, post + 0.055, quarter, post + 0.045, rear, glass);
			if (rails) {
				panel(detail, quarter, quarter + 0.085, rear, rear + 0.085, rubber);
				panel(
					detail,
					quarter + 0.085,
					end - 0.18,
					rear + 0.085,
					b - 0.13,
					glass,
				);
			}
			panel(paint, end - 0.18, end, b - 0.13, b);
		}
		paint.quad(
			[high, top, a],
			[high, top, b],
			[high * 0.92, roof, b - 0.065],
			[high * 0.92, roof, a + 0.065],
		);
		detail.box(
			s * w * 0.96,
			belt - 0.04,
			(base + end) / 2,
			0.024,
			0.018,
			end - base,
			van ? trim : silver,
		);
		detail.box(
			s * w * 0.959,
			sill + 0.017,
			0,
			0.062,
			0.087,
			2 * (axle - corner),
			trim,
		);
		for (const z of [post - 0.18, van ? 0.14 : axle - 0.39])
			detail.box(
				s * w,
				belt - 0.177,
				z,
				0.038,
				0.043,
				0.176,
				van ? rubber : silver,
			);
		for (const z of [post, -axle + corner + 0.055]) {
			detail.quad(
				[s * w * 0.97, sill, z],
				[s * w * 0.97, sill, z + 0.012],
				[s * w * 1.003, belt - 0.1, z + 0.012],
				[s * w * 1.003, belt - 0.1, z],
				trim,
			);
		}
		if (rails)
			detail.box(
				high * 0.82,
				roof + 0.035,
				(a + b) / 2,
				0.055,
				0.064,
				b - a - 0.12,
				trim,
			);
		detail.box(
			s * w * 0.97,
			belt + 0.06,
			base + 0.38,
			0.26,
			0.055,
			0.07,
			rubber,
		);
		paint.box(
			s * (w + 0.103),
			belt + 0.106,
			base + 0.37,
			0.184,
			van ? 0.24 : 0.115,
			0.14,
		);
		detail.box(
			s * (w + 0.103),
			belt + 0.107,
			base + 0.443,
			0.153,
			van ? 0.213 : 0.084,
			0.008,
			silver,
		);
	}
	const cap = w - inset - 0.07;
	paint.quad(
		[-cap * 0.92, roof, a + 0.065],
		[cap * 0.92, roof, a + 0.065],
		[cap * 0.92, roof, b - 0.065],
		[-cap * 0.92, roof, b - 0.065],
	);
	for (const s of [-1, 1]) {
		const front = s < 0,
			z = front ? base : end,
			t = front ? a : b;
		const solid = van && !front;
		const lower = width(z) * 0.91;
		const surface = solid ? paint : detail;
		surface.quad(
			[-lower, belt, z],
			[lower, belt, z],
			[cap, top, t],
			[-cap, top, t],
			solid ? 0xffffff : glass,
		);
		paint.quad(
			[-cap, top, t],
			[cap, top, t],
			[cap * 0.92, roof, t - s * 0.065],
			[-cap * 0.92, roof, t - s * 0.065],
		);
		if (!solid) {
			// Window seals follow the rake of the windshield and rear glass.
			for (const side of [-1, 1]) {
				const low = side * lower,
					high = side * cap;
				paint.quad(
					[low, belt, z + s * 0.008],
					[low - side * 0.053, belt, z + s * 0.008],
					[high - side * 0.045, top, t + s * 0.008],
					[high, top, t + s * 0.008],
				);
			}
			detail.box(
				0,
				belt + 0.022,
				z - s * 0.012,
				lower * 1.95,
				0.034,
				0.07,
				rubber,
			);
			if (!front) {
				detail.box(0, top, t + 0.008, 0.4, 0.029, 0.026, 0x9c1421);
				if (name !== "sedan")
					detail.box(0.13, belt + 0.058, z - 0.012, 0.57, 0.027, 0.065, trim);
			}
		}
		const nose = s * l,
			h = shoulder(nose),
			x = width(nose);
		paint.quad(
			[-x * 0.965, sill, nose],
			[x * 0.965, sill, nose],
			[x, h - 0.1, nose],
			[-x, h - 0.1, nose],
		);
		paint.quad(
			[-x, h - 0.1, nose],
			[x, h - 0.1, nose],
			[x * 0.91, h, nose],
			[-x * 0.91, h, nose],
		);
		detail.box(0, 0.262, nose + s * 0.012, x * 1.81, 0.087, 0.065, rubber);
		for (const k of [-1, 1]) {
			detail.box(
				k * (w - 0.247),
				front ? belt - 0.294 : belt - 0.19,
				nose + s * 0.009,
				0.4,
				0.133,
				0.028,
				front ? trim : 0x73142b,
			);
			detail.box(
				k * (w - 0.16),
				front ? belt - 0.3 : belt - 0.24,
				nose + s * 0.036,
				0.055,
				0.066,
				0.033,
				0xf99f33,
			);
		}
		const plate = front ? 0.525 : 0.62;
		detail.box(0, plate, nose + s * 0.022, 0.52, 0.165, 0.036, rubber);
		detail.box(0, plate, nose + s * 0.044, 0.45, 0.119, 0.013, 0xf0eee0);
		// Seven-segment fleet plates, different for each body series.
		const plateNumber =
			Math.round(m.length * 100) * 103 + Math.round(roof * 100);
		for (const [index, letter] of String(plateNumber).split("").entries()) {
			const mask = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111][Number(letter)];
			for (const [bit, [u, v]] of [
				[0, 1],
				[1, 0.5],
				[1, -0.5],
				[0, -1],
				[-1, -0.5],
				[-1, 0.5],
				[0, 0],
			].entries()) {
				if (!(mask & (1 << bit))) continue;
				const cx = (index - 2) * 0.066 + u * 0.018,
					cy = plate + v * 0.035;
				const dx = u ? 0.005 : 0.021,
					dy = u ? 0.019 : 0.005;
				const at = (i: number, j: number): P => [
					-s * (cx + dx * i),
					cy + dy * j,
					nose + s * 0.053,
				];
				detail.quad(at(-1, -1), at(1, -1), at(1, 1), at(-1, 1), rubber);
			}
		}
		if (front) {
			detail.box(0, h - 0.213, nose - 0.015, 0.81, 0.232, 0.042, rubber);
			for (let i = -1; i <= 1; i++)
				detail.box(
					0,
					h - 0.215 + i * 0.061,
					nose - 0.039,
					0.774,
					0.013,
					0.012,
					silver,
				);
		} else {
			detail.box(0, h - 0.144, nose + 0.018, 1.22, 0.029, 0.04, silver);
			if (van) {
				detail.box(0, 0.9, nose + 0.012, 0.024, 0.58, 0.033, trim);
				detail.quad(
					[-0.012, belt, end + 0.008],
					[0.012, belt, end + 0.008],
					[0.012, top, b + 0.008],
					[-0.012, top, b + 0.008],
					trim,
				);
				for (const side of [-1, 1]) {
					for (const y of [0.66, 1.02])
						detail.box(
							side * (w - 0.194),
							y,
							nose + 0.028,
							0.146,
							0.048,
							0.048,
							trim,
						);
					detail.box(
						side * 0.14,
						belt - 0.062,
						nose + 0.02,
						0.15,
						0.055,
						0.076,
						rubber,
					);
				}
			}
		}
		detail.box(0, h - 0.179, nose + s * 0.054, 0.09, 0.067, 0.023, silver);
	}
	return [paint.build(), detail.build()];
}

// A single geometry for both wheel faces, with tire, inset hub and alloy spokes.
export function roadWheel() {
	const mesh = new Surface();
	for (const s of [-1, 1]) {
		const pt = (x: number, r: number, t: number): P => [
			x * s,
			r * Math.sin(t),
			r * Math.cos(t),
		];
		for (let i = 0; i < 20; i++) {
			const a = (i * Math.PI) / 10,
				b = a + Math.PI / 10;
			mesh.quad(
				pt(0, 1, a),
				pt(0.26, 1, a),
				pt(0.26, 1, b),
				pt(0, 1, b),
				rubber,
			);
			mesh.quad(
				pt(0.26, 1, a),
				pt(0.31, 0.89, a),
				pt(0.31, 0.89, b),
				pt(0.26, 1, b),
				0x292a2d,
			);
			mesh.quad(
				pt(0.31, 0.89, a),
				pt(0.31, 0.66, a),
				pt(0.31, 0.66, b),
				pt(0.31, 0.89, b),
				rubber,
			);
			mesh.quad(
				pt(0.31, 0.66, a),
				pt(0.308, 0.59, a),
				pt(0.308, 0.59, b),
				pt(0.31, 0.66, b),
				silver,
			);
			mesh.quad(
				pt(0.308, 0.59, a),
				pt(0.31, 0.16, a),
				pt(0.31, 0.16, b),
				pt(0.308, 0.59, b),
				i % 4 === 0 ? silver : trim,
			);
		}
	}
	mesh.box(0, 0, 0, 0.655, 0.25, 0.25, silver);
	return mesh.build();
}
