import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({
	channel: "chrome",
	args: ["--enable-unsafe-swiftshader"],
});
try {
	const page = await browser.newPage({
		viewport: { width: 1376, height: 820 },
	});
	page.on("pageerror", (err) => {
		console.error(err);
		process.exitCode = 1;
	});
	page.setDefaultTimeout(10000);
	const shot = async (name) =>
		page.screenshot({ path: "/tmp/arena-" + name + ".jpg", quality: 92 });
	const click = (name) =>
		page.getByRole("button", { name, exact: true }).click();
	const key = (code) => page.keyboard.press(code);
	await page.goto(process.env.GAME_URL || "http://localhost:4173");
	await click("Garage");
	await click("Drift arena");
	await page.getByText(/6 clear/i).waitFor();
	await page.locator(".beacons > div:visible").first().waitFor();
	await shot("start");
	await key("g");
	assert.match(await page.locator(".stability").innerText(), /off/i);
	await key("m");
	await click("Select Slalom");
	await shot("map");
	await click("Start here");
	await page
		.locator("#info")
		.filter({ hasText: /slalom/i })
		.waitFor();
	await shot("staging");
	await key("m");
	await key("Backspace");
	await page.locator("#lab-radar").waitFor();
	await key("t");
	await page
		.locator("#lab-status")
		.filter({ hasText: /score attack/i })
		.waitFor();
	await page.keyboard.down("w");
	await page.waitForTimeout(1700);
	await page.keyboard.down("Space");
	await page.keyboard.down("d");
	await page.locator('#slide[data-live="yes"]').waitFor();
	await page.waitForTimeout(1300);
	await shot("attack");
	for (const key of ["d", "Space", "w"]) await page.keyboard.up(key);
	await page
		.getByRole("button", { name: /Run again/i })
		.waitFor({ timeout: 100000 });
	const points = await page.evaluate(
		() => JSON.parse(localStorage.neon1).arenaBest,
	);
	assert.ok(points > 0);
	await shot("score");
	await key("Backspace");
	await click("Main menu");
	await page.reload();
	await click("Garage");
	await click("Drift arena");
	await key("m");
	await page
		.getByText(new RegExp("Personal best.*" + points.toLocaleString(), "i"))
		.waitFor();
	console.log("Score attack persisted", points);
} finally {
	await browser.close();
}
