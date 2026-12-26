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
	await p.getByText("Free roam", { exact: true }).click();
	await p.keyboard.down("w");
	await p.waitForFunction(
		() => document.querySelector("#slide")?.textContent?.includes("IMPACT"),
		null,
		{ timeout: 18000 },
	);
	await p.keyboard.up("w");
	await p.waitForTimeout(230);
	console.log(await p.locator("#speed").innerText());
	assert.doesNotMatch(await p.locator("#speed").innerText(), /HP 100/);
	await p.screenshot({ path: "/tmp/impact.jpg" });
} finally {
	await b.close();
}
