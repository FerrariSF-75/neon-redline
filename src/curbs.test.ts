import { expect, test } from "vitest";
import {
	checkCurb,
	curbState,
	lip,
	rise,
	roadEnvelope,
	wheelHeights,
} from "./curbs";
import { spawn, drive, step } from "./drive";
import { begin, events, point, update } from "./race";
import { nearest } from "./roads";
import { dailyCourse } from "./dailyCourse";
import { revs, selectGear } from "./motor";
function edge(offset: number) {
	const line = events[0].line;
	const pos = point(line, 35, nearest(...line[35]).width + offset);
	return Object.assign(spawn(), pos);
}
test("a car can climb a raised curb and drive back without a crash", () => {
	const p = edge(-0.7);
	expect(wheelHeights(p.x, p.z, p.a)).toEqual([0, 0, 0, 0]);
	p.a += Math.PI / 2;
	p.v = 10;
	for (let i = 0; i < 45; i++) drive(p, {}, 0, 1, roadEnvelope);
	expect(nearest(p.x, p.z).clearance).toBeGreaterThan(lip);
	expect(wheelHeights(p.x, p.z, p.a)).toContain(rise);
	p.a -= Math.PI;
	for (let i = 0; i < 55; i++) drive(p, {}, 0, 1, roadEnvelope);
	expect(nearest(p.x, p.z).clearance).toBeLessThan(0);
	expect(p.hp).toBe(100);
	expect(p.hit).toBe(0);
});
test("short clips are free, riding the lip costs five seconds once, reentry rearms", () => {
	const c = curbState();
	const advance = (d: number, ticks: number, speed = 24) => {
		for (let i = 0; i < ticks; i++) checkCurb(c, d, speed, step);
		return c.penalty;
	};
	expect(advance(0.65, 34)).toBe(0);
	expect(advance(-1, 40)).toBe(0);
	expect(advance(0.65, 46)).toBe(5);
	expect(advance(2, 500)).toBe(5);
	expect(advance(-1, 12)).toBe(5);
	expect(advance(2, 12)).toBe(5);
	advance(-1, 36);
	expect(advance(2, 1)).toBe(10);
	expect(advance(2, 500, 0)).toBe(10);
});
test("race and timed clocks include cuts, countdown, drift and pursuit are exempt", () => {
	for (const r of [
		begin(0),
		begin(1),
		begin(4),
		begin(6),
		dailyCourse(0),
		begin(5),
		begin(16),
	]) {
		const p = edge(2);
		update(r, p, step);
		expect(r.curb.penalty).toBe(0);
		r.time = 1;
		update(r, p, step);
		const seconds = r.hunt || r.kind === "Drift" ? 0 : 5;
		expect(r.time).toBeCloseTo(1 + step + seconds);
		expect(r.curb.penalty).toBe(seconds);
	}
	const trial = begin(4);
	trial.time = trial.limit - 3;
	update(trial, edge(2), step);
	expect(trial.outcome).toBe("Time expired");
});
test("a rival finishing in the penalty window beats the penalized driver", () => {
	const r = begin(0);
	r.time = 40;
	update(r, edge(2), step);
	r.next = r.path.length - 1;
	r.bots[0].s = r.next - 1;
	r.bots[0].v = 40;
	update(r, spawn(...r.path[r.next]), step);
	expect(r.rank).toBe(2);
	expect(r.done && !r.won).toBe(true);
	expect(r.time).toBeCloseTo(45 + step * 2);
});
test("shifts drop RPM without hunting at the threshold and load raises launch revs", () => {
	expect(selectGear(14, 1)).toBe(2);
	expect(selectGear(13.9, 2)).toBe(2);
	expect(selectGear(11, 2)).toBe(1);
	expect(selectGear(-1, 1)).toBe(0);
	for (let id = 0; id < 6; id++) {
		expect(revs(id, 1, 13.9, 1, 0)).toBeGreaterThan(revs(id, 2, 14, 1, 0));
		expect(revs(id, 1, 0, 1, 0)).toBeGreaterThan(revs(id, 1, 0, 0, 0));
	}
});

import { vi } from "vitest";
import { daily, finishDaily, recordDaily, startDaily } from "./daily";
test("daily leaderboard time and ghost frames include exactly five seconds at the cut", async () => {
	const previous = daily.board;
	const status = daily.status;
	const board = {
		day: 1,
		index: 0,
		expires: 1,
		page: 0,
		more: false,
		me: "test",
		rows: [],
		trace: [],
	};
	daily.board = board;
	let submission: { ms: number; trace: number[] } | undefined;
	vi.stubGlobal("fetch", async (_url: string, options: RequestInit) => {
		submission = JSON.parse(String(options.body));
		return Response.json(board);
	});
	try {
		const r = startDaily();
		const p = edge(-1);
		r.time = 0;
		recordDaily(p, r);
		Object.assign(p, edge(2));
		update(r, p, step);
		recordDaily(p, r);
		for (let i = 0; i < 11; i++) {
			update(r, p, step);
			recordDaily(p, r);
		}
		await finishDaily(p, r);
		expect(submission?.ms).toBe(5100);
		expect(submission?.trace).toHaveLength(52 * 3);
	} finally {
		daily.board = previous;
		daily.status = status;
		vi.unstubAllGlobals();
	}
});
