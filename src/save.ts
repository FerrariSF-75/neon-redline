import type { Race } from "./race";
export const cars = [
	"Kairo S2",
	"Kairo R7",
	"Vortex GT",
	"Aurel V8",
	"Veloce X9",
	"Nexus Zero",
];
export const colors = [
	"#00c2d0",
	"#fe195d",
	"#ff9800",
	"#eeeeff",
	"#733bff",
	"#252632",
];
const fresh = () => ({
	version: 1,
	credits: 0,
	rep: 0,
	car: 0,
	owned: [0],
	paint: [0, 1, 2, 3, 4, 5],
	engine: cars.map(() => 0),
	best: cars.map(() => 0),
	wins: 0,
	runs: 0,
	quality: 1,
	volume: 25,
	difficulty: 1,
});
export function parse(raw: string) {
	const input = JSON.parse(raw);
	if (!input || typeof input !== "object" || Array.isArray(input))
		throw Error();
	const data = Object.fromEntries(
		Object.entries(fresh()).map(([k, v]) => [k, input[k] ?? v]),
	);
	for (const [key, val] of Object.entries(fresh())) {
		const item = data[key];
		if (
			Array.isArray(val)
				? !Array.isArray(item) ||
					item.length > 6 ||
					item.length < val.length ||
					item.some((n) => !Number.isFinite(n) || n < 0)
				: !Number.isFinite(item) || item < 0
		)
			throw Error("Invalid save");
	}
	if (
		data.version !== 1 ||
		!cars[data.car] ||
		!data.owned.includes(data.car) ||
		data.paint.some((n: number) => !colors[n]) ||
		data.engine.some((n: number) => n > 3) ||
		data.volume > 100 ||
		!Number.isInteger(data.quality) ||
		data.quality > 2 ||
		data.difficulty < 0.5 ||
		data.difficulty > 2
	)
		throw Error("Invalid values");
	return data as ReturnType<typeof fresh>;
}
function load() {
	try {
		return parse(localStorage.getItem("neon1") || "{}");
	} catch {
		return fresh();
	}
}
export const save = load();
export function persist() {
	try {
		localStorage.setItem("neon1", JSON.stringify(save));
	} catch {
		console.warn("Local save unavailable");
	}
}
export function reward(r: Race) {
	const cr = r.won ? 1000 + r.id * 250 : 250,
		rep = r.won ? 50 : 10;
	save.runs++;
	save.credits += cr;
	save.rep += rep;
	if (r.won) save.wins++;
	if (r.next === r.path.length)
		save.best[r.id] = Math.min(save.best[r.id] || Infinity, r.time);
	persist();
	return "+" + cr + " CR　 +" + rep + " REP";
}
export function backup() {
	const a = document.createElement("a");
	a.href = URL.createObjectURL(
		new Blob([JSON.stringify(save)], { type: "application/json" }),
	);
	a.download = "neon-career.json";
	a.click();
	setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function restore(refresh: () => void) {
	const input = document.createElement("input");
	input.type = "file";
	input.accept = ".json";
	input.onchange = async () => {
		const file = input.files?.[0];
		if (!file) return;
		try {
			if (file.size > 8192) throw Error();
			const data = parse(await file.text());
			if (confirm("Replace this career with the selected save?")) {
				Object.assign(save, data);
				refresh();
			}
		} catch {
			alert("Unsupported or damaged save.");
		}
	};
	input.click();
}
export function erase(refresh: () => void) {
	if (
		confirm(
			"Reset your local career and settings? Export a copy first to keep them.",
		)
	) {
		Object.assign(save, fresh());
		refresh();
	}
}
