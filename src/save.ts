import { allParts } from "./damage";
import type { Race } from "./race";
import { mapVersion } from "./mapVersion";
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
	"#ffd246",
	"#a4faff",
];
const fresh = () => ({
	version: 1,
	stage: 0,
	wanted: 0,
	duels: Array(10).fill(0) as number[],
	credits: 0,
	rep: 0,
	car: 0,
	owned: [0],
	paint: [0, 1, 2, 3, 4, 5],
	engine: cars.map(() => 0),
	best: Array(18).fill(0) as number[],
	legacy: cars.map(() => 0),
	previousCityBest: Array(18).fill(0) as number[],
	mapVersion,
	heat: 0,
	attempts: 0,
	escapes: 0,
	captures: 0,
	longest: 0,
	earned: 0,
	drift: 0,
	chain: 0,
	arenaBest: 0,
	handling: cars.map(() => 0),
	driftMode: 1,
	meters: cars.map(() => 0),
	visited: [0, 0, 0, 0, 1, 0],
	assist: 1,
	reduced: 0,
	integrity: 100,
	vehicleHP: cars.map(() => 100),
	brokenParts: cars.map(() => 0),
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
	if (input.mapVersion === undefined) {
		input.legacy = input.best;
		delete input.best;
	} else if (input.mapVersion === 2) {
		input.previousCityBest = input.best;
		delete input.best;
		input.mapVersion = mapVersion;
	}
	if (input.mapVersion === undefined && input.difficulty === 1.2)
		input.difficulty = 1.25;
	const data = Object.fromEntries(
		Object.entries(fresh()).map(([k, v]) => [k, input[k] ?? v]),
	);
	for (const [key, val] of Object.entries(fresh())) {
		const item = data[key];
		if (
			Array.isArray(val)
				? !Array.isArray(item) ||
					item.length > (key === "owned" ? 6 : val.length) ||
					item.length < val.length ||
					item.some((n) => !Number.isFinite(n) || n < 0)
				: !Number.isFinite(item) || item < 0
		)
			throw Error("Invalid save");
	}
	if (
		data.version !== 1 ||
		!Number.isInteger(data.stage) ||
		data.stage > 18 ||
		!Number.isInteger(data.wanted) ||
		data.wanted > 5 ||
		data.duels.some((x: number) => !Number.isSafeInteger(x)) ||
		![0, 1, 2].includes(data.driftMode) ||
		data.handling.some((n: number) => ![0, 1, 2].includes(n)) ||
		data.mapVersion !== mapVersion ||
		data.heat > 5 ||
		!Number.isInteger(data.heat) ||
		data.integrity > 100 ||
		data.vehicleHP.some((hp: number) => hp > 100) ||
		data.brokenParts.some(
			(mask: number) => !Number.isInteger(mask) || mask > allParts,
		) ||
		data.owned.some((n: number) => !cars[n]) ||
		!cars[data.car] ||
		!data.owned.includes(data.car) ||
		data.paint.some((n: number) => !colors[n]) ||
		data.engine.some((n: number) => n > 3) ||
		![0, 1].includes(data.assist) ||
		data.volume > 100 ||
		!Number.isInteger(data.quality) ||
		data.quality > 2 ||
		![0.8, 1, 1.13, 1.25, 1.4].includes(data.difficulty) ||
		data.difficulty > 2
	)
		throw Error("Invalid values");
	// Keep the legacy backup format, but never carry damage into a new run.
	data.integrity = 100;
	data.vehicleHP.fill(100);
	data.brokenParts.fill(0);
	return data as ReturnType<typeof fresh>;
}
export type Profile = ReturnType<typeof fresh>;
const key = "neon-road-v1";
function load(career = false) {
	try {
		const raw = localStorage.getItem(career ? key : "neon1");
		if (raw) return parse(raw);
		if (career)
			return {
				...fresh(),
				credits: 350,
				visited: [1, 0, 0, 0, 0, 0],
				difficulty: 0.8,
			};
	} catch {}
	return fresh();
}
const arcade = load(),
	story = load(true);
export let save = arcade;
export let campaign = false;
export function equip(id: number) {
	save.car = id;
}
export function toggleStability() {
	arcade.assist = story.assist = 1 - save.assist;
	persist();
}
export function switchProfile(active: boolean) {
	persist();
	campaign = active;
	save = active ? story : arcade;
	if (active)
		Object.assign(story, {
			quality: arcade.quality,
			volume: arcade.volume,
			reduced: arcade.reduced,
			assist: arcade.assist,
		});
}
export function persist() {
	try {
		if (typeof localStorage === "undefined") return;
		localStorage.setItem(campaign ? key : "neon1", JSON.stringify(save));
	} catch {
		console.warn("Local save unavailable");
	}
}
export function reward(r: Race) {
	const cr = r.hunt
		? Math.floor(
				r.unbanked * (r.won ? 1 : r.outcome === "Abandoned" ? 0 : 0.15),
			)
		: Math.floor((r.won ? 800 + 250 * r.rating : 130) * r.difficulty);
	const rep = r.hunt ? (r.won ? r.heat * 65 : 0) : r.won ? 50 : 5;
	if (r.hunt) {
		save.attempts++;
		save.longest = Math.max(save.longest, r.time);
		if (r.outcome === "Captured") save.captures++;
		if (r.won) {
			save.escapes++;
			save.heat = Math.max(save.heat, r.heat);
			if (!r.shuffled) save.best[r.id] = Math.max(save.best[r.id], r.tokens);
		}
	} else {
		save.runs++;
		if (r.won) save.wins++;
		if (r.next === r.path.length)
			save.best[r.id] =
				r.kind === "Drift"
					? Math.max(r.score, save.best[r.id])
					: Math.min(save.best[r.id] || Infinity, r.time);
	}
	save.drift = Math.max(save.drift, r.score);
	save.earned += cr;
	save.credits += cr;
	save.rep += rep;
	persist();
	return "+" + cr + " CR　 +" + rep + " REP";
}
export function backup() {
	const a = document.createElement("a");
	a.href = URL.createObjectURL(
		new Blob([JSON.stringify(save)], { type: "application/json" }),
	);
	a.download = campaign ? "road-to-redline.json" : "neon-arcade.json";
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
			if (
				confirm(
					campaign
						? "Replace Road to Redline progress?"
						: "Replace this arcade save?",
				)
			) {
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
			"Reset your arcade save and settings? Export a copy first to keep them.",
		)
	) {
		Object.assign(save, fresh());
		refresh();
	}
}
