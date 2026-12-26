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
	await p.getByText("Garage", { exact: true }).click();
	await p.getByText("Drift arena", { exact: true }).click();
	await p.keyboard.down("w");
	await p.keyboard.down("ShiftLeft");
	const speed = p.locator("#speed");
	await p.waitForFunction(
		() => document.querySelector("#speed")?.innerText.includes("BOOST"),
		null,
		{ timeout: 5000 },
	);
	await p.waitForFunction(
		() =>
			/N₂O 1\d% BOOST/.test(document.querySelector("#speed")?.innerText || ""),
		null,
		{ timeout: 7500 },
	);
	console.log(await speed.innerText());
	await p.keyboard.up("ShiftLeft");
	await p.waitForFunction(
		() => document.querySelector("#speed")?.innerText.includes("LOCKED"),
		null,
		{ timeout: 2000 },
	);
	console.log(await speed.innerText());
	assert.match(await speed.innerText(), /LOCKED/);
} finally {
	await b.close();
}
