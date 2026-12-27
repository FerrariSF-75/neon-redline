import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
	channel: "chrome",
	args: ["--enable-unsafe-swiftshader"],
});
try {
	const p = await b.newPage({ viewport: { width: 1280, height: 760 } });
	p.on("pageerror", (e) => {
		console.error(e);
		process.exitCode = 1;
	});
	p.setDefaultTimeout(7000);
	await p.goto(process.env.GAME_URL || "http://localhost:4173");
	const click = (name) => p.getByText(name, { exact: true }).click();
	const shot = async (name) => {
		await p.waitForTimeout(400);
		await p.screenshot({ path: "/tmp/" + name + ".jpg" });
	};
	const career = () => click("Career · Road to Redline");
	await career();
	await shot("career");
	await click("Garage");
	assert.equal(
		await p.getByRole("button", { name: /repair|tow to/i }).count(),
		0,
	);
	assert.match(await p.locator("#wallet").innerText(), /350 CR/);
	await click("Back");
	await click("Phone · 0 rivals");
	await click("Accept challenge");
	await p.keyboard.down("w");
	await p.waitForTimeout(4600);
	await shot("careerDrive");
	await p.keyboard.up("w");
	await p.keyboard.press("Escape");
	await click("Return to career");
	await click("Main menu");
	await p.reload();
	await career();
	console.log(await p.locator(".details").innerText());
	assert.match(await p.locator(".details").innerText(), /100 HP/);
	await click("Main menu");
	assert.equal(
		await p.evaluate(() => JSON.parse(localStorage.neon1).credits),
		0,
	);
	await p.evaluate(() => {
		const d = JSON.parse(localStorage["neon-road-v1"]);
		Object.assign(d, {
			stage: 2,
			owned: [0, 1],
			duels: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0],
		});
		localStorage["neon-road-v1"] = JSON.stringify(d);
	});
	await p.reload();
	await career();
	await click("Phone · 1 rivals");
	await shot("inbox");
	await click("Rematch");
	await p.waitForTimeout(3900);
	await shot("careerDuel");
	console.log(await p.locator("#info").innerText());
	assert.match(await p.locator("#info").innerText(), /Juno/i);
} finally {
	await b.close();
}
