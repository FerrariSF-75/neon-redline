import { events, type Race } from "./race";
import { cars, type Profile } from "./save";

export const chapters = [
	{ district: 0, title: "First ignition", reward: 1 },
	{ district: 2, title: "Furnace shift", reward: 2 },
	{ district: 3, title: "Against the tide", reward: 3 },
	{ district: 4, title: "Rush hour", reward: 4 },
	{ district: 1, title: "Over the skyline", reward: 5 },
	{ district: 5, title: "City championship", reward: -1 },
];
export const drivers = [
	[
		"Juno",
		"#ff325b",
		"Late braker",
		"You got the S2 running. Bring it to Powerline. A podium gets you in.",
	],
	[
		"Forge",
		"#ff962a",
		"Corner specialist",
		"The factory lights are on. Meet me at the old stamping plant.",
	],
	[
		"Mira",
		"#67ffe5",
		"Slipstream",
		"The ferry leaves at midnight. Catch me before it sails.",
	],
	[
		"Rook",
		"#9e75ff",
		"Defender",
		"You beat my teammate. Now take the waterfront from me.",
	],
	[
		"Iris",
		"#fa568d",
		"Fast starter",
		"Downtown is packed. The first gap is mine.",
	],
	[
		"Kade",
		"#ffd94a",
		"Closer",
		"One car drops out at every split. Still want my keys?",
	],
	[
		"Sol",
		"#5cb6ff",
		"Top speed",
		"I heard you took downtown. See you above the city.",
	],
	[
		"Nyx",
		"#adff57",
		"Corner specialist",
		"One clean lap. My Zero is yours if you finish first.",
	],
	[
		"Echo",
		"#f4f1ff",
		"Defender",
		"Welcome underground. Last place gets cut. Make it through to face Vale.",
	],
	[
		"Vale",
		"#ff4936",
		"All-rounder",
		"Six districts. One last run across the city. Bring your fastest car.",
	],
];
export const stages = [
	[0, 5, -1, "Slide through the outer hills to earn your invitation."],
	[0, 11, 0, ""],
	[1, 9, -1, "Chain the foundry gates. Keep the car clear of the walls."],
	[1, 3, 1, ""],
	[2, 12, -1, "Beat the dock clock to get on Mira’s grid."],
	[2, 2, 2, ""],
	[2, 7, 3, ""],
	[3, 0, 4, ""],
	[3, 16, -1, "Security traced the last race. Collect the rings and escape."],
	[3, 6, 5, ""],
	[4, 10, -1, "Post a qualifying time on the expressway."],
	[4, 8, 6, ""],
	[4, 1, 7, ""],
	[5, 4, -1, "Set the opening time in the underground series."],
	[5, 13, -1, "Prove your control on the spillway."],
	[
		5,
		17,
		-1,
		"Security sealed the reactor. Survive the pursuit to reopen the grid.",
	],
	[5, 14, 8, ""],
	[5, 15, 9, ""],
].map(([chapter, id, driver, message], index) => ({
	chapter: Number(chapter),
	id: Number(id),
	driver: Number(driver),
	message: String(message),
	index,
	night: [1, 3, 5, 6, 8, 9, 11, 12, 14, 15, 16, 17].includes(index),
}));
export type Stage = (typeof stages)[number];
export const boss = (s: Stage) => stages[s.index + 1]?.chapter !== s.chapter;
export const repairCost = (profile: Profile, id = profile.car) =>
	Math.ceil(
		(100 - (id === profile.car ? profile.integrity : profile.vehicleHP[id])) *
			6,
	) + (profile.brokenParts[id] ? 35 : 0);
export function goal(s: Stage) {
	const kind = events[s.id].kind;
	return s.index === 0
		? "Score 300 pts and finish · W + turn + tap Space"
		: kind === "Trial"
			? "Beat the clock"
			: kind === "Drift"
				? "Reach target and finish in time"
				: kind === "Manhunt"
					? "Collect rings and escape"
					: s.index === 1
						? "Finish in the top three"
						: "Finish first";
}
export function prepare(r: Race, s: Stage, profile: Profile) {
	if (s.index === 0) {
		r.quota = 300;
		r.limit = Math.max(r.limit, 180);
	}
	if (s.driver < 0) return;
	r.bots.forEach((b, i) => {
		b.identity = (s.driver + i * 3) % drivers.length;
		const tier = Math.min(4, profile.duels[b.identity]);
		b.pace *= (i === 0 ? 1.04 : 0.97) + tier * 0.045;
		b.style = [0, 1, 2, 3, 4, 2, 0, 1, 3, 4][b.identity];
		b.tier = tier;
	});
}
export function settle(profile: Profile, s: Stage, r: Race) {
	if (r.id !== s.id || !r.done || profile.stage < s.index) return "";
	if (s.index === 1 && r.outcome === "Finished" && r.rank <= 3) {
		r.won = true;
		r.outcome = "Podium";
	}
	profile.wanted = Math.max(
		0,
		Math.min(
			5,
			profile.wanted + (r.hunt ? (r.won ? -2 : 1) : s.night ? 1 : -1),
		),
	);
	if (!r.won) return "Challenge open · Retry anytime";
	if (s.driver >= 0) profile.duels[s.driver]++;
	if (s.index < profile.stage) return "Rematch won";
	profile.stage++;
	if (!boss(s)) return "Next invitation received";
	const prize = chapters[s.chapter].reward;
	if (prize < 0) {
		profile.paint[profile.car] = 7;
		return "City champion · Ice livery earned";
	}
	if (!profile.owned.includes(prize)) profile.owned.push(prize);
	return cars[prize] + " unlocked";
}
