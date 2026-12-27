import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { runnerImport } from "vite";
import { chromium } from "playwright";
import service from "./dist/_worker.js";
const {
	module: { dailyCourse },
} = await runnerImport("./src/dailyCourse.ts");
const sql = new DatabaseSync(":memory:");
const { module: { mapVersion } } = await runnerImport("./src/mapVersion.ts");
const env = {
	SCORES: {
		prepare(query) {
			const statement = sql.prepare(query);
			let args = [];
			return {
				bind(...v) {
					args = v;
					return this;
				},
				run: () => statement.run(...args),
				all: () => ({ results: statement.all(...args) }),
				first: () => statement.get(...args),
			};
		},
		batch: (items) => items.map((item) => item.run()),
	},
};
const origin = "http://localhost:4173";
async function api(cookie = "", data, city = mapVersion) {
	const response = await service.fetch(
		new Request(origin + "/api/daily?city=" + city, {
			headers: { cookie, origin, "content-type": "application/json" },
			method: data ? "POST" : "GET",
			body: data ? JSON.stringify(data) : undefined,
		}),
		env,
	);
	return {
		cookie: response.headers.get("set-cookie")?.split(";")[0],
		status: response.status,
		body: await response.json(),
	};
}
const a = await api(),
	b = await api();
assert.equal(a.status, 200);
assert.equal(a.body.city, mapVersion);
assert.equal((await api(a.cookie, undefined, mapVersion - 1)).status, 409);
sql.prepare("INSERT INTO city_times VALUES (?,?,?,?,?)").run(mapVersion - 1,a.body.day,"old-course-record",1000,"[]");
assert.equal((await api(a.cookie)).body.rows.length, 0);
assert.notEqual(a.body.me, b.body.me);
const r = dailyCourse(a.body.index);
function trial(subdivisions) {
	const trace = [];
	for (let i = 1; i < r.line.length; i++) {
		const [x, z] = r.line[i - 1],
			[u, v] = r.line[i];
		for (let j = 0; j < subdivisions; j++)
			trace.push(
				Math.round((x + ((u - x) * j) / subdivisions) * 10),
				Math.round((z + ((v - z) * j) / subdivisions) * 10),
				Math.round(Math.atan2(u - x, z - v) * 1000),
			);
	}
	trace.push(Math.round(r.line[0][0] * 10), Math.round(r.line[0][1] * 10), 0);
	return { day: a.body.day, ms: (trace.length / 3 - 1) * 100, trace };
}
const fast = trial(1),
	slow = trial(2);
assert.equal((await api(a.cookie, slow)).status, 200);
assert.equal((await api(b.cookie, fast)).body.leader, b.body.me);
assert.equal((await api(a.cookie, fast)).body.pb, fast.ms);
const board = (await api(a.cookie, slow)).body;
assert.equal(board.rows.length, 2);
assert.equal(board.pb, fast.ms);
assert.deepEqual(board.trace, fast.trace);
assert.equal((await api(a.cookie, { ...fast, ms: 1000 })).status, 400);
assert.equal((await api(a.cookie, { ...fast, day: fast.day - 1 })).status, 400);
console.log(
	"Two drivers, best-only ranking, replay and rejection checks passed",
);
const browser = await chromium.launch({
	channel: "chrome",
	args: ["--enable-unsafe-swiftshader"],
});
try {
	const p = await browser.newPage({ viewport: { width: 1280, height: 760 } });
	p.on("pageerror", (e) => {
		console.error(e);
		process.exitCode = 1;
	});
	if (!process.env.GAME_URL)
		await p.route("**/api/daily**", (route) => route.fulfill({ json: board }));
	await p.goto(process.env.GAME_URL || origin);
	const click = (name) =>
		p.getByText(name, { exact: true }).click({ timeout: 8000 });
	await click("Daily trial");
	await click("Leader ghost · On");
	await click("Leader ghost · Off");
	await p.screenshot({ path: "/tmp/dailyMenu.jpg" });
	await click("Start timed run");
	await p.waitForTimeout(3410);
	console.log(await p.locator("#info").innerText());
	await p.screenshot({ path: "/tmp/dailyRun.jpg" });
	await p.keyboard.press("r");
	await p.waitForTimeout(200);
	assert.match(await p.locator("#info").innerText(), /^[23]$/);
} finally {
	await browser.close();
}
