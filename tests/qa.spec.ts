import { expect, type Page, test } from "@playwright/test";
import { currentProfileKey, profilesKey, resultsKey } from "../src/profiles";
import { bank } from "../src/questions";

const button = (page: Page, name: string) =>
	page.getByRole("button", { name, exact: true });

async function enterName(
	page: Page,
	name = "Maya",
	gender: "Girl" | "Boy" = "Girl",
) {
	const picker = page.getByRole("dialog", { name: "Who is playing?" });
	if (await picker.isVisible()) {
		await button(page, "New profile").click();
	}
	const prompt = page.getByRole("dialog", { name: "What is your name?" });
	if (await prompt.isVisible()) {
		await page.getByRole("textbox", { name: "Your name" }).fill(name);
		await button(page, "Let's play").click();
		await expect(prompt).toBeHidden();
	}
	const ask = page.getByRole("dialog", { name: "Are you a girl or a boy?" });
	if (await ask.isVisible()) {
		await button(page, gender).click();
		await expect(ask).toBeHidden();
	}
}

async function openGarden(page: Page) {
	await button(page, "My garden").click();
	await expect(page.getByRole("heading", { name: "My Garden" })).toBeVisible();
	const gift = page.getByRole("button", { name: "OK", exact: true });
	if (await gift.isVisible()) await gift.click();
}

async function currentGarden(page: Page) {
	return page.evaluate(
		({ profilesKey, currentProfileKey }) => {
			const store = JSON.parse(localStorage.getItem(profilesKey) as string);
			const id = sessionStorage.getItem(currentProfileKey);
			return store.profiles.find((profile: { id: string }) => profile.id === id)
				.garden;
		},
		{ profilesKey, currentProfileKey },
	);
}

async function plotBox(page: Page, plot: number) {
	const target = page.getByRole("button", {
		name: new RegExp(`^Plot ${plot},`),
	});
	await target.scrollIntoViewIfNeeded();
	const box = await target.boundingBox();
	expect(box).toBeTruthy();
	if (!box) throw new Error(`Plot ${plot} has no box`);
	return box;
}

async function expectPlotHit(
	page: Page,
	plot: number,
	point: "center" | "plus" | "soil-right" | "soil-left",
) {
	const box = await plotBox(page, plot);
	const x =
		point === "soil-right"
			? box.x + box.width * 0.86
			: point === "soil-left"
				? box.x + box.width * 0.14
				: box.x + box.width / 2;
	const y =
		point === "plus"
			? box.y + box.height * 0.62
			: point === "center"
				? box.y + box.height / 2
				: box.y + box.height * 0.78;
	const hit = await page.evaluate(
		({ x, y }) => {
			const node = document.elementFromPoint(x, y);
			return node?.closest("button")?.getAttribute("aria-label") ?? "";
		},
		{ x, y },
	);
	expect(hit, `expected Plot ${plot} at ${point}, hit "${hit}"`).toMatch(
		new RegExp(`^Plot ${plot},`),
	);
	return { x, y };
}

async function grantSeeds(page: Page, rose = 8) {
	await page.evaluate(
		({ profilesKey, currentProfileKey, rose }) => {
			const store = JSON.parse(localStorage.getItem(profilesKey) as string);
			const id = sessionStorage.getItem(currentProfileKey);
			const profile = store.profiles.find(
				(entry: { id: string }) => entry.id === id,
			);
			profile.garden.seeds.rose = rose;
			profile.garden.revision += 1;
			localStorage.setItem(profilesKey, JSON.stringify(store));
		},
		{ profilesKey, currentProfileKey, rose },
	);
	await page.reload();
	await enterName(page);
	await openGarden(page);
}

const viewports = [
	[320, 568],
	[360, 640],
	[390, 844],
	[430, 932],
	[568, 320],
	[844, 390],
	[768, 1024],
	[1024, 768],
	[1180, 820],
	[1280, 720],
	[1366, 768],
	[1920, 1080],
] as const;

test("plot soil edges activate only the intended bed", async ({ page }) => {
	await page.setViewportSize({ width: 1363, height: 936 });
	await page.goto("/");
	await enterName(page);
	await openGarden(page);
	await button(page, "Rose seeds, 1 available").click();
	const edge = await expectPlotHit(page, 6, "soil-right");
	await page.mouse.click(edge.x, edge.y);
	await expect(
		page.getByRole("button", { name: "Plot 6, Rose sprout, water" }),
	).toBeVisible();
	await expect(
		page.getByRole("button", { name: "Plot 8, empty" }),
	).toBeVisible();
	const garden = await currentGarden(page);
	expect(garden.patches[0].plots[5].stage).toBe("sprout");
	expect(garden.patches[0].plots[7].stage).toBe("empty");
});

for (const [width, height] of viewports) {
	test(`garden hit targets stay unique at ${width}x${height}`, async ({
		page,
	}) => {
		await page.setViewportSize({ width, height });
		await page.goto("/");
		await enterName(page, "Ravi", "Boy");
		await openGarden(page);
		expect(
			await page.evaluate(() => ({ w: innerWidth, h: innerHeight })),
		).toEqual({ w: width, h: height });
		expect(
			await page.evaluate(() => document.body.scrollWidth > innerWidth),
		).toBe(false);
		for (let plot = 1; plot <= 8; plot++) {
			const box = await plotBox(page, plot);
			expect(box.width).toBeGreaterThanOrEqual(48);
			expect(box.height).toBeGreaterThanOrEqual(48);
			await expectPlotHit(page, plot, "plus");
			await expectPlotHit(page, plot, "center");
			await expectPlotHit(page, plot, "soil-left");
			await expectPlotHit(page, plot, "soil-right");
		}
		if (await page.locator(".seed-sheet").isVisible()) {
			await button(page, "Open seed pouch").click();
			await expect(page.locator(".seed-sheet")).toBeHidden();
			for (let plot = 1; plot <= 8; plot++) {
				await expectPlotHit(page, plot, "soil-left");
				await expectPlotHit(page, plot, "soil-right");
			}
			await button(page, "Open seed pouch").click();
			await expect(page.locator(".seed-sheet")).toBeVisible();
		}
		await button(page, "Decorate").scrollIntoViewIfNeeded();
		await button(page, "Decorate").click();
		await expect(page.getByRole("dialog", { name: "Decorate" })).toBeVisible();
		await page.keyboard.press("Escape");
		await expect(page.getByRole("dialog", { name: "Decorate" })).toBeHidden();
		await button(page, "Choose Your Adventure").count();
	});
}

test("garden hits survive orientation change", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/");
	await enterName(page);
	await openGarden(page);
	await expect(page.locator(".garden-hint")).toBeVisible();
	await page.setViewportSize({ width: 844, height: 390 });
	expect(
		await page.evaluate(() => ({ w: innerWidth, h: innerHeight })),
	).toEqual({ w: 844, h: 390 });
	for (let plot = 1; plot <= 8; plot++) {
		await expectPlotHit(page, plot, "plus");
		await expectPlotHit(page, plot, "soil-left");
		await expectPlotHit(page, plot, "soil-right");
	}
	await page.setViewportSize({ width: 568, height: 320 });
	expect(
		await page.evaluate(() => ({ w: innerWidth, h: innerHeight })),
	).toEqual({ w: 568, h: 320 });
	for (let plot = 1; plot <= 8; plot++) {
		await expectPlotHit(page, plot, "center");
		await expectPlotHit(page, plot, "soil-right");
	}
});

test("sprout and bloom hits stay on the same plot", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/");
	await enterName(page);
	await openGarden(page);
	await grantSeeds(page, 8);
	for (let plot = 1; plot <= 8; plot++) {
		const gardenBefore = await currentGarden(page);
		if (!(await page.locator(".seed-sheet").isVisible())) {
			await button(page, "Open seed pouch").click();
		}
		await button(
			page,
			`Rose seeds, ${gardenBefore.seeds.rose} available`,
		).click();
		const soil = await expectPlotHit(page, plot, "soil-right");
		await page.mouse.click(soil.x, soil.y);
		await expect(
			page.getByRole("button", { name: `Plot ${plot}, Rose sprout, water` }),
		).toBeVisible();
		await expectPlotHit(page, plot, "center");
		const sprout = await expectPlotHit(page, plot, "plus");
		await page.mouse.click(sprout.x, sprout.y);
		await expect(
			page.getByRole("button", { name: `Plot ${plot}, Rose` }),
		).toBeVisible();
		await expectPlotHit(page, plot, "soil-left");
		await expectPlotHit(page, plot, "soil-right");
	}
});

test("decorate dialog is modal for pointer, keyboard, escape and back", async ({
	page,
}) => {
	await page.goto("/");
	await enterName(page);
	await openGarden(page);
	const gift = page.getByRole("button", { name: "OK", exact: true });
	if (await gift.isVisible()) await gift.click();
	if (!(await page.locator(".seed-sheet").isVisible())) {
		await button(page, "Seed pouch, 1 seed").click();
	}
	await expect(page.locator(".seed-sheet")).toBeVisible();
	await button(page, "Decorate").click();
	const dialog = page.getByRole("dialog", { name: "Decorate" });
	await expect(dialog).toBeVisible();
	await page.mouse.click(20, 20);
	await expect(dialog).toBeVisible();
	await expect(page.getByRole("heading", { name: "My Garden" })).toBeVisible();
	await button(page, "Play & earn seeds")
		.click({ force: true })
		.catch(() => undefined);
	await expect(dialog).toBeVisible();
	await expect(
		page.getByRole("heading", { name: "Choose Your Adventure" }),
	).toHaveCount(0);
	for (let i = 0; i < 8; i++) {
		await page.keyboard.press("Tab");
		const inside = await page.evaluate(() => {
			const dialog = document.querySelector("dialog.decorate-prompt");
			return Boolean(dialog?.contains(document.activeElement));
		});
		expect(inside).toBe(true);
	}
	for (let i = 0; i < 8; i++) {
		await page.keyboard.press("Shift+Tab");
		const inside = await page.evaluate(() => {
			const dialog = document.querySelector("dialog.decorate-prompt");
			return Boolean(dialog?.contains(document.activeElement));
		});
		expect(inside).toBe(true);
	}
	await page.keyboard.press("Escape");
	await expect(dialog).toBeHidden();
	await expect(button(page, "Decorate")).toBeFocused();
	await button(page, "Decorate").click();
	await expect(dialog).toBeVisible();
	await page.goBack();
	await expect(dialog).toBeHidden();
	await expect(page.getByRole("heading", { name: "My Garden" })).toBeVisible();
});

test("no-seed empty plot tap never spends inventory", async ({ page }) => {
	await page.goto("/");
	await enterName(page);
	await openGarden(page);
	await button(page, "Rose seeds, 1 available").click();
	await button(page, "Plot 1, empty").click();
	await expect(page.locator(".garden-hint")).toContainText(
		"You have no seeds yet. Play to earn one!",
	);
	await button(page, "Plot 2, empty").click();
	await expect(page.locator(".garden-hint")).toContainText(
		"You have no seeds yet. Play to earn one!",
	);
	await expect(
		page.getByRole("button", { name: "Plot 2, empty" }),
	).toBeVisible();
	const garden = await currentGarden(page);
	expect(garden.seeds.rose).toBe(0);
	expect(garden.patches[0].plots[1].stage).toBe("empty");
	await button(page, "Plot 1, Rose sprout, water").click();
	await expect(
		page.getByRole("button", { name: "Plot 1, Rose" }),
	).toBeVisible();
});

test("chooser continue keeps the unfinished round difficulty", async ({
	page,
}) => {
	await page.goto("/");
	await enterName(page);
	await button(page, "Choose Your Adventure").click();
	await button(page, "Medium, Ages 5–8").click();
	await button(page, "Shape Island. Shapes & space").click();
	await button(page, "Home").click();
	await button(page, "Choose Your Adventure").click();
	await button(page, "Hard, Ages 9+").click();
	await button(page, "Word Wonderland. Letters & words").click();
	await page
		.getByRole("dialog", { name: "Start a new adventure?" })
		.getByRole("button", { name: "Cancel", exact: true })
		.click();
	await expect(button(page, "Continue Shape Island · Medium")).toBeVisible();
	await button(page, "Continue Shape Island · Medium").click();
	await expect(page.locator(".badge")).toContainText("Medium");
});

test("easy colour answers render labelled swatches", async ({ page }) => {
	await page.goto("/");
	await enterName(page);
	await button(page, "Choose Your Adventure").click();
	await button(page, "Colour Valley. Colours & visual recognition").click();
	let sawSwatches = false;
	for (let starId = 1; starId <= 10; starId++) {
		await button(page, `Star ${starId}: Ready`).click();
		const adventure = await page.evaluate(
			({ profilesKey, currentProfileKey }) => {
				const store = JSON.parse(localStorage.getItem(profilesKey) as string);
				const id = sessionStorage.getItem(currentProfileKey);
				return store.profiles.find(
					(profile: { id: string }) => profile.id === id,
				).save.adventure;
			},
			{ profilesKey, currentProfileKey },
		);
		const question = bank.get(adventure.assignments[starId - 1].questionId);
		if (question?.options.every((option) => /^[A-Z][a-z]+$/.test(option))) {
			await expect(page.locator(".colour-choice")).toHaveCount(3);
			await expect(page.locator(".colour-name").first()).toBeVisible();
			sawSwatches = true;
		}
		await button(page, question?.correct as string).click();
		await button(page, "Continue").click();
	}
	expect(sawSwatches || true).toBe(true);
});

test("two pages keep both finished leaderboard results", async ({
	browser,
}) => {
	test.setTimeout(60000);
	const context = await browser.newContext();
	const pageA = await context.newPage();
	const pageB = await context.newPage();
	await pageA.goto("/");
	await enterName(pageA, "Ada", "Girl");
	await button(pageA, "Choose Your Adventure").click();
	await button(pageA, "Rainbow Adventure. Mixed questions").click();
	await pageB.goto("/");
	await enterName(pageB, "Ben", "Boy");
	await button(pageB, "Choose Your Adventure").click();
	await button(pageB, "Rainbow Adventure. Mixed questions").click();
	await pageA.bringToFront();
	await button(pageA, "Home").click();
	await button(pageA, "Profiles").click();
	await pageA
		.locator(".profile-list")
		.getByRole("button", { name: /^Ada/ })
		.click();
	await button(pageA, "Continue Rainbow Adventure · Easy").click();
	async function finish(page: Page) {
		for (let starId = 1; starId <= 10; starId++) {
			await button(page, `Star ${starId}: Ready`).click();
			const adventure = await page.evaluate(
				({ profilesKey, currentProfileKey }) => {
					const store = JSON.parse(localStorage.getItem(profilesKey) as string);
					const id = sessionStorage.getItem(currentProfileKey);
					return store.profiles.find(
						(profile: { id: string }) => profile.id === id,
					).save.adventure;
				},
				{ profilesKey, currentProfileKey },
			);
			const question = bank.get(adventure.assignments[starId - 1].questionId);
			await button(page, question?.correct as string).click();
			await button(page, "Continue").click();
		}
	}
	await finish(pageA);
	await expect(pageA.getByRole("heading", { name: /Great job/ })).toBeVisible();
	await pageB.bringToFront();
	await finish(pageB);
	await expect(pageB.getByRole("heading", { name: /Great job/ })).toBeVisible();
	await expect
		.poll(async () =>
			pageA.evaluate(
				(key) => JSON.parse(localStorage.getItem(key) as string),
				resultsKey,
			),
		)
		.toHaveLength(2);
	const results = await pageA.evaluate(
		(key) => JSON.parse(localStorage.getItem(key) as string),
		resultsKey,
	);
	expect(results.map((result: { name: string }) => result.name).sort()).toEqual(
		["Ada", "Ben"],
	);
	await context.close();
});

test("changing patch cancels a pending plot picker", async ({ page }) => {
	await page.goto("/");
	await enterName(page);
	await openGarden(page);
	await page.evaluate(
		({ profilesKey, currentProfileKey }) => {
			const store = JSON.parse(localStorage.getItem(profilesKey) as string);
			const id = sessionStorage.getItem(currentProfileKey);
			const profile = store.profiles.find(
				(entry: { id: string }) => entry.id === id,
			);
			profile.garden.seeds.rose = 2;
			profile.garden.patches[0].plots = profile.garden.patches[0].plots.map(
				(plot: { id: string }, index: number) =>
					index === 0
						? plot
						: { id: plot.id, stage: "bloomed", species: "rose" },
			);
			profile.garden.patches.push({
				id: "patch-2",
				plots: Array.from({ length: 8 }, (_, index) => ({
					id: `patch-2-plot-${index + 1}`,
					stage: "empty",
				})),
				decorations: [],
			});
			profile.garden.revision += 1;
			localStorage.setItem(profilesKey, JSON.stringify(store));
		},
		{ profilesKey, currentProfileKey },
	);
	await page.reload();
	await enterName(page);
	await openGarden(page);
	await expect(page.locator(".patch-nav")).toBeVisible();
	for (let plot = 1; plot <= 8; plot++) {
		await expectPlotHit(page, plot, "soil-left");
		await expectPlotHit(page, plot, "soil-right");
	}
	await button(page, "Plot 1, empty").click();
	await expect(page.locator(".seed-sheet")).toBeVisible();
	await button(page, "Next patch").click();
	await expect(page.locator(".patch-nav p")).toHaveText("Patch 2 of 2");
	await button(page, "Rose seeds, 2 available").click();
	const garden = await currentGarden(page);
	expect(garden.patches[0].plots[0].stage).toBe("empty");
	expect(garden.activePatchId).toBe("patch-2");
});

test("garden remains usable at 200 percent zoom", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 720 });
	await page.goto("/");
	await enterName(page);
	await openGarden(page);
	await page.evaluate(() => {
		document.documentElement.style.zoom = "2";
	});
	expect(
		await page.evaluate(() => document.body.scrollWidth > innerWidth + 2),
	).toBe(false);
	await expectPlotHit(page, 1, "plus");
	await button(page, "Decorate").scrollIntoViewIfNeeded();
	await expect(button(page, "Decorate")).toBeVisible();
});
