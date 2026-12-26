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
	const click = (text) =>
		p.getByText(text, { exact: true }).click({ timeout: 6000 });
	const snap = async (name) => {
		await p.screenshot({ path: "/tmp/" + name + ".jpg" });
		console.log(name, await p.locator("#slide").allTextContents());
	};
	const keys = p.keyboard;
	await click("Garage");
	for (let i = 0; i < 6; i++) {
		await snap("model" + i);
		await click("Next vehicle　 →");
	}
	await click("Setup · Balanced");
	await click("Setup · Grip");
	await snap("settingsD");
	await click("Drift arena");
	await keys.down("w");
	await p.waitForTimeout(1700);
	await keys.down("Space");
	await keys.down("d");
	await p.waitForTimeout(180);
	await keys.up("Space");
	await p.waitForTimeout(1100);
	await snap("driftR");
	assert.match(await p.locator("#slide").innerText(), /drifting/i);
	await keys.up("d");
	await keys.down("a");
	await p.waitForTimeout(1100);
	await snap("driftL");
	await keys.up("Space");
	await keys.up("a");
	await keys.up("w");
	await p.waitForTimeout(400);
	await snap("recover");
	await keys.press("r");
	await p.waitForTimeout(250);
	assert.match(await p.locator("#speed").innerText(), /HP 100/);
	await keys.press("Escape");
	await click("Back");
	await click("Garage");
	await p
		.getByText("Setup · Balanced", { exact: true })
		.waitFor({ timeout: 3000 });
	await click("Back");
	await click("Free roam");
	await p.waitForTimeout(750);
	await snap("street");
	await keys.down("w");
	await p.waitForTimeout(2600);
	await snap("avenue");
	await keys.press("c");
	await keys.press("c");
	await p.waitForTimeout(350);
	await snap("hood");
} finally {
	await b.close();
}
