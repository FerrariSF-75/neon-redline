import { expect, test } from "vitest";
import { chapters, stages, boss, prepare, settle, drivers } from "./career";
import { begin, end } from "./race";
import { parse } from "./save";

test("all 18 events progress in order with six boss rewards and ten returning rivals", () => {
	let profile = parse("{}");
	expect(new Set(stages.map((s) => s.id)).size).toBe(18);
	expect(stages.filter(boss)).toHaveLength(chapters.length);
	for (const stage of stages) {
		const r = begin(stage.id);
		prepare(r, stage, profile);
		if (stage.driver >= 0) expect(r.bots[0].identity).toBe(stage.driver);
		end(r, r.hunt ? "Escaped" : "Victory");
		settle(profile, stage, r);
		expect(profile.stage).toBe(stage.index + 1);
		profile = parse(JSON.stringify(profile));
	}
	expect(profile.owned).toEqual([0, 1, 2, 3, 4, 5]);
	expect(profile.duels).toEqual(drivers.map(() => 1));
	expect(profile.paint[profile.car]).toBe(7);
});
test("loss and out-of-order victory cannot unlock prizes", () => {
	const profile = parse("{}");
	for (const s of [stages[0], stages[17]]) {
		const r = begin(s.id);
		end(r, s.index ? "Victory" : "Time expired");
		settle(profile, s, r);
	}
	expect(profile.stage).toBe(0);
	expect(profile.owned).toEqual([0]);
});
test("podium unlocks the R7 once and upgraded rematches preserve the next event", () => {
	const profile = parse('{"stage":1}'),
		stage = stages[1];
	const start = () => begin(stage.id, 1, 1, false, () => 0.5);
	const r = start();
	prepare(r, stage, profile);
	r.rank = 3;
	end(r, "Finished");
	settle(profile, stage, r);
	const again = start();
	prepare(again, stage, profile);
	expect(again.bots[0].pace).toBeGreaterThan(r.bots[0].pace);
	end(again, "Victory");
	settle(profile, stage, again);
	expect(profile.stage).toBe(2);
	expect(profile.owned).toEqual([0, 1]);
});
