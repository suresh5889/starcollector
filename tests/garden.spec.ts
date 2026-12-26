import { expect, type Page, test } from "@playwright/test";
import { currentProfileKey, profilesKey } from "../src/profiles";
import { bank } from "../src/questions";

const button = (page: Page, name: string) =>
	page.getByRole("button", { name, exact: true });

async function enterName(
	page: Page,
	name = "Maya",
	gender: "Girl" | "Boy" = "Girl",
) {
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

async function confirmFirstPlay(page: Page) {
	const chooser = page.getByRole("heading", {
		name: "Choose Your Adventure",
	});
	if (!(await chooser.isVisible())) {
		await button(page, "Choose Your Adventure").click();
	}
	await button(page, "Rainbow Adventure. Mixed questions").click();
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

async function currentAdventure(page: Page) {
	return page.evaluate(
		({ profilesKey, currentProfileKey }) => {
			const store = JSON.parse(localStorage.getItem(profilesKey) as string);
			const id = sessionStorage.getItem(currentProfileKey);
			return store.profiles.find((profile: { id: string }) => profile.id === id)
				.save.adventure;
		},
		{ profilesKey, currentProfileKey },
	);
}

async function finishEasyRound(page: Page) {
	for (let starId = 1; starId <= 10; starId++) {
		await button(page, `Star ${starId}: Ready`).click();
		const adventure = await currentAdventure(page);
		const assignment = adventure.assignments.find(
			(entry: { starId: number }) => entry.starId === starId,
		);
		const question = bank.get(assignment.questionId);
		await button(page, question?.correct as string).click();
		await button(page, "Continue").click();
	}
}

async function plantAvailableSeeds(page: Page) {
	for (let plot = 1; plot <= 8; plot++) {
		const garden = await currentGarden(page);
		const species = (["rose", "daisy", "sunflower"] as const).find(
			(entry) => garden.seeds[entry] > 0,
		);
		if (!species) break;
		const label = species[0].toUpperCase() + species.slice(1);
		await button(
			page,
			`${label} seeds, ${garden.seeds[species]} available`,
		).click();
		await button(page, `Plot ${plot}, empty`).click();
	}
}

test("new player can open an empty garden, earn a seed, plant and water", async ({
	page,
}) => {
	await page.goto("/");
	await enterName(page, "Maya", "Girl");
	await button(page, "My garden").click();
	await expect(page.getByRole("heading", { name: "My Garden" })).toBeVisible();
	const gift = page.getByRole("button", { name: "OK", exact: true });
	if (await gift.isVisible()) await gift.click();
	await expect(page.locator(".plot")).toHaveCount(8);
	await expect(page.locator(".seed-badge")).toContainText("1 seed");
	await expect(page.locator(".garden-badges .star-badge")).toContainText(
		"0 stars",
	);
	await expect(button(page, "Play & earn seeds")).toBeVisible();
	await button(page, "Rose seeds, 1 available").click();
	await button(page, "Plot 1, empty").click();
	await button(page, "Plot 1, Rose sprout, water").click();
	await button(page, "Play & earn seeds").click();
	await confirmFirstPlay(page);
	await button(page, "Star 1: Ready").click();
	const adventure = await page.evaluate(
		({ profilesKey, currentProfileKey }) => {
			const store = JSON.parse(localStorage.getItem(profilesKey) as string);
			const id = sessionStorage.getItem(currentProfileKey);
			return store.profiles.find((profile: { id: string }) => profile.id === id)
				.save.adventure;
		},
		{ profilesKey, currentProfileKey },
	);
	const q = bank.get(adventure.assignments[0].questionId);
	await button(page, q?.correct as string).click();
	await expect(page.locator(".prize")).toContainText("You earned a seed!");
	await expect(page.locator(".prize")).toContainText("Rose");
	await button(page, "Continue").click();
	await button(page, "My garden").click();
	await expect(page.locator(".seed-badge")).toContainText("1 seed");
	await button(page, "Rose seeds, 1 available").click();
	await button(page, "Plot 2, empty").click();
	await expect(
		page.getByRole("button", { name: "Plot 2, Rose sprout, water" }),
	).toBeVisible();
	await expect(page.locator(".seed-badge")).toContainText("0 seeds");
	await button(page, "Plot 2, Rose sprout, water").click();
	await expect(
		page.getByRole("button", { name: "Plot 2, Rose" }),
	).toBeVisible();
	await page.reload();
	await enterName(page);
	await button(page, "My garden").click();
	await expect(
		page.getByRole("button", { name: "Plot 2, Rose" }),
	).toBeVisible();
	const garden = await currentGarden(page);
	expect(garden.stars).toBe(1);
	expect(garden.seeds.rose).toBe(0);
	expect(garden.patches[0].plots[0].stage).toBe("bloomed");
	expect(garden.patches[0].plots[1].stage).toBe("bloomed");
});

test("two profiles keep separate gardens across a switch", async ({ page }) => {
	await page.goto("/");
	await enterName(page, "Maya", "Girl");
	await confirmFirstPlay(page);
	await button(page, "Star 1: Ready").click();
	const adventure = await page.evaluate(
		({ profilesKey, currentProfileKey }) => {
			const store = JSON.parse(localStorage.getItem(profilesKey) as string);
			const id = sessionStorage.getItem(currentProfileKey);
			return store.profiles.find((profile: { id: string }) => profile.id === id)
				.save.adventure;
		},
		{ profilesKey, currentProfileKey },
	);
	await button(
		page,
		bank.get(adventure.assignments[0].questionId)?.correct as string,
	).click();
	await button(page, "Continue").click();
	await button(page, "My garden").click();
	await button(page, "Rose seeds, 1 available").click();
	await button(page, "Plot 1, empty").click();
	await button(page, "Plot 1, Rose sprout, water").click();
	await button(page, "Home").click();
	await button(page, "Profiles").click();
	await button(page, "New profile").click();
	await enterName(page, "Ravi", "Boy");
	await button(page, "My garden").click();
	await expect(page.locator(".plot.empty")).toHaveCount(8);
	await expect(page.locator(".seed-badge")).toContainText("1 seed");
	await button(page, "Home").click();
	await button(page, "Profiles").click();
	await page
		.locator(".profile-list")
		.getByRole("button", { name: /^Maya/ })
		.click();
	await button(page, "My garden").click();
	await expect(
		page.getByRole("button", { name: "Plot 1, Rose" }),
	).toBeVisible();
	await expect(page.locator(".garden-badges .star-badge")).toContainText(
		"1 star",
	);
});

for (const [width, height] of [
	[320, 568],
	[390, 844],
] as const) {
	test(`garden controls stay reachable at ${width}x${height}`, async ({
		page,
	}) => {
		await page.setViewportSize({ width, height });
		await page.goto("/");
		await enterName(page, "Ravi", "Boy");
		await button(page, "My garden").click();
		await expect(
			page.getByRole("heading", { name: "My Garden" }),
		).toBeVisible();
		const play = button(page, "Play & earn seeds");
		await play.scrollIntoViewIfNeeded();
		const box = await play.boundingBox();
		expect(box).toBeTruthy();
		expect(box?.height ?? 0).toBeGreaterThanOrEqual(48);
		expect(box?.y ?? -1).toBeGreaterThanOrEqual(0);
		expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(height);
		await expect(button(page, "Decorate")).toBeVisible();
		await expect(button(page, "Rose seeds, 1 available")).toBeVisible();
		await play.click();
		await expect(
			page.getByRole("heading", { name: "Choose Your Adventure" }),
		).toBeVisible();
	});
}

test("legacy garden stars migrate into blooms without granting seeds", async ({
	page,
}) => {
	await page.goto("/");
	await enterName(page, "Maya", "Girl");
	await page.evaluate((key) => {
		const store = JSON.parse(localStorage.getItem(key) as string);
		const profile = store.profiles[0];
		profile.gardenStars = 3;
		delete profile.garden;
		localStorage.setItem(
			key,
			JSON.stringify({ schemaVersion: 1, profiles: [profile] }),
		);
	}, profilesKey);
	await page.reload();
	await enterName(page);
	await button(page, "My garden").click();
	await expect(page.locator(".garden-badges .star-badge")).toContainText(
		"3 stars",
	);
	await expect(page.locator(".seed-badge")).toContainText("0 seeds");
	await expect(page.locator(".plot.bloomed")).toHaveCount(3);
	await page.reload();
	await enterName(page);
	await button(page, "My garden").click();
	await expect(page.locator(".plot.bloomed")).toHaveCount(3);
	await expect(page.locator(".garden-badges .star-badge")).toContainText(
		"3 stars",
	);
});

test("decoration unlocks can be toggled and a full patch can grow", async ({
	page,
}) => {
	await page.goto("/");
	await enterName(page, "Maya", "Girl");
	await confirmFirstPlay(page);
	await finishEasyRound(page);
	await expect(page.locator(".unlock-toast")).toContainText(
		"You unlocked a birdhouse!",
	);
	await button(page, "My garden").click();
	await expect(page.locator(".living-scene")).toHaveCount(1);
	await expect(page.locator(".garden-badges .star-badge")).toContainText(
		"10 stars",
	);
	await button(page, "Decorate").click();
	const butterfly = page
		.locator(".decor-card")
		.filter({ hasText: "Butterfly" });
	await expect(butterfly).toContainText("Off");
	await expect(
		page.locator(".decor-card").filter({ hasText: "Birdhouse" }),
	).toContainText("Off");
	await expect(
		page.locator(".decor-card").filter({ hasText: "Stepping stones" }),
	).toBeDisabled();
	await butterfly.click();
	await expect(page.locator(".garden-decor .butterfly")).toHaveCount(1);
	await butterfly.click();
	await expect(page.locator(".garden-decor .butterfly")).toHaveCount(0);
	await butterfly.click();
	await button(page, "Close").click();
	await button(page, "Play & earn seeds").click();
	await button(page, "Rainbow Adventure. Mixed questions").click();
	await finishEasyRound(page);
	await button(page, "My garden").click();
	await plantAvailableSeeds(page);
	await expect(button(page, "New patch")).toBeVisible();
	await button(page, "New patch").click();
	await expect(page.locator(".patch-nav p")).toHaveText("Patch 2 of 2");
	await expect(page.locator(".plot.empty")).toHaveCount(8);
	await button(page, "Previous patch").click();
	await expect(page.locator(".plot.sprout")).toHaveCount(8);
	await expect(page.locator(".garden-decor .butterfly")).toHaveCount(1);
});
