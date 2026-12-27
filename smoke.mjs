import { chromium } from "playwright";
const browser = await chromium.launch({
	channel: "chrome",
	args: ["--enable-unsafe-swiftshader"],
});
try {
	const page = await browser.newPage({
		viewport: { width: 1200, height: 750 },
	});
	page.on("pageerror", (e) => {
		console.log(e);
		process.exitCode = 1;
	});
	page.on("console", (m) => {
		if (m.type() === "error") {
			console.error(m.text());
			process.exitCode = 1;
		}
	});
	await page.goto(process.env.GAME_URL || "http://localhost:4173");
	const click = (name) =>
		page.getByText(name, { exact: true }).click({ timeout: 5000 });
	const shot = async (name) => {
		await page.waitForTimeout(600);
		await page.screenshot({ path: "/tmp/" + name + ".jpg" });
	};
	await shot("home");
	await click("Free roam");
	await shot("roam");
	await page.keyboard.down("w");
	await page.waitForTimeout(1500);
	await page.keyboard.down("d");
	await page.waitForTimeout(400);
	await page.keyboard.up("d");
	await shot("turn");
	console.log(
		await page.locator("#speed").innerText(),
		await page.evaluate(async () => {
			const t = performance.now();
			for (let i = 0; i < 60; i++) await new Promise(requestAnimationFrame);
			return 60000 / (performance.now() - t);
		}),
	);
	await page.keyboard.up("w");
	await page.keyboard.press("m");
	await shot("atlas");
	await click("Start event");
	await shot("pulse");
	await page.keyboard.down("w");
	await page.waitForFunction(
		() => document.querySelector("#info")?.textContent?.match(/m\s+2\/\d+$/),
		null,
		{ timeout: 16000 },
	);
	await page.keyboard.up("w");
	await shot("pulseDrive");
	await page.keyboard.press("Escape");
	page.once("dialog", (dialog) => dialog.accept());
	await click("Main menu");
	await click("MANHUNT");
	await shot("hunter");
	await click("Start pursuit");
	await page.waitForTimeout(3700);
	await shot("pursuit");
	await page.getByText("Captured", { exact: true }).waitFor({ timeout: 60000 });
	await shot("lost");
	await click("Back");
	await click("Statistics");
	await shot("stats");
	await page.reload();
	await click("Statistics");
	await page.getByText(/Captures 1/).waitFor({ timeout: 4000 });
	await page.addInitScript(() => {
		const data = JSON.parse(localStorage.getItem("neon1"));
		Object.assign(data, {
			car: 5,
			owned: [0, 2, 5],
			heat: 4,
			integrity: 100,
			difficulty: 1.4,
			visited: [1, 1, 1, 1, 1, 1],
		});
		localStorage.setItem("neon1", JSON.stringify(data));
	});
	await page.reload();
	await click("MANHUNT");
	for (const name of [
		"01 · Patrol",
		"02 · Alert",
		"03 · Lockdown",
		"04 · Overdrive",
	])
		await click(name);
	await click("Shuffle · 100 routes");
	await click("Prism vault");
	await click("Start pursuit");
	await page.keyboard.down("w");
	await page.waitForTimeout(5500);
	await shot("blackout");
	await page.keyboard.up("w");
	await page.keyboard.press("Escape");
	await click("Abandon");
	await click("Back");
	for (const [district, name] of [
		["outer", "Outer District"],
		["skyline", "Skyline Expressway"],
		["industry", "Industrial Sector"],
		["pier", "Waterfront"],
		["underground", "Underground"],
	]) {
		await click("World map");
		await page
			.getByLabel("Destination")
			.selectOption({ label: name + " garage" });
		await click("Fast travel");
		await shot(district);
		await page.keyboard.press("Escape");
		await click("Main menu");
	}
} finally {
	await browser.close();
}
