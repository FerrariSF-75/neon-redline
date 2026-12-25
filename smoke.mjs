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
		if (m.type() === "error") console.error(m.text());
	});
	await page.goto("http://localhost:4173");
	const click = (name) =>
		page.getByText(name, { exact: true }).click({ timeout: 5000 });
	const shot = async (name) => {
		await page.waitForTimeout(600);
		await page.screenshot({ path: "/tmp/" + name + ".jpg" });
	};
	await shot("home");
	await click("Free roam");
	await page.keyboard.down("w");
	await shot("drive");
	console.log(
		"frame rate",
		await page.evaluate(async () => {
			const start = performance.now();
			for (let i = 0; i < 15; i++) await new Promise(requestAnimationFrame);
			return 15000 / (performance.now() - start);
		}),
	);
	await page.keyboard.press("c");
	await page.keyboard.press("m");
	await shot("map");
	await page.keyboard.press("m");
	await page.keyboard.press("c");
	await page.keyboard.press("c");
	console.log(await page.locator("#speed").innerText());
	await page.keyboard.up("w");
	await page.keyboard.press("Escape");
	await click("Main menu");
	await click("Quick race");
	await page.keyboard.down("w");
	await shot("race");
	await page.getByText("Victory", { exact: true }).waitFor({ timeout: 120000 });
	await shot("finish");
	await click("Back");
	await click("Garage");
	await click("Engine 0 / 3　600 CR");
	await page.reload();
	await click("Garage");
	await shot("garage");
	await page.getByText(/Engine 1/).waitFor();
	await click("Back");
	await click("Settings");
	await click("Graphics · Medium");
	await click("Engine volume · 25%");
	await click("Back");
	await click("Events");
	await click("Prism circuit");
	await shot("circuit");
} finally {
	await browser.close();
}
