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
	assert.match(await p.locator("#speed").innerText(), /HP 100/);
	await p.screenshot({ path: "/tmp/impact.jpg" });
	const click = (name) => p.getByRole("button", { name, exact: true }).click();
	await p.keyboard.press("Escape");
	await click("Resume");
	await p.locator("#speed").filter({ hasText: "HP 100" }).waitFor();
	assert.match(await p.locator("#speed").innerText(), /HP 100/);
	await p.keyboard.press("r");
	await p.waitForFunction(() =>
		document.querySelector("#speed")?.textContent?.includes("0 KM/H"),
	);
	assert.match(await p.locator("#speed").innerText(), /HP 100/);
	await p.keyboard.press("Escape");
	await click("Main menu");
	const profile = await p.evaluate(() => JSON.parse(localStorage.neon1));
	assert.equal(profile.integrity, 100);
	assert.ok(profile.brokenParts.every((bits) => bits === 0));
	assert.ok(profile.vehicleHP.every((hp) => hp === 100));
	await click("Free roam");
	await p.getByText(/HP 100/).waitFor();
	console.log(
		"Free roam impact caused no damage. Pause, reset and menu preserved full HP.",
	);
} finally {
	await b.close();
}
