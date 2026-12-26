import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
	channel: "chrome",
	args: ["--enable-unsafe-swiftshader"],
});
try {
	const p = await b.newPage({ viewport: { width: 1360, height: 800 } });
	p.on("pageerror", (e) => {
		console.error(e);
		process.exitCode = 1;
	});
	p.on("console", (m) => {
		if (m.type() === "error") {
			console.error(m.text());
			process.exitCode = 1;
		}
	});
	await p.goto(process.env.GAME_URL || "http://localhost:4173");
	const click = (name) =>
		p.getByText(name, { exact: true }).click({ timeout: 5000 });
	const snap = async (name) => {
		await p.waitForTimeout(450);
		await p.screenshot({ path: "/tmp/" + name + ".jpg" });
	};
	await click("MANHUNT");
	await click("Start pursuit");
	await snap("huntGrid");
	await p.keyboard.press("m");
	await snap("huntPlan");
	const name = await p.locator("h2").innerText();
	console.log(name);
	await p.keyboard.press("m");
	await p.keyboard.press("Escape");
	await click("Restart");
	await p.keyboard.press("m");
	assert.notEqual(await p.locator("h2").innerText(), name);
	console.log(await p.locator("h2").innerText());
	await p.keyboard.press("m");
	await p.keyboard.down("w");
	await p.waitForTimeout(4800);
	await snap("huntRun");
	console.log(await p.locator("#info").innerText());
} finally {
	await b.close();
}
