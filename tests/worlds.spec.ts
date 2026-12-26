import { expect, type Page, test } from "@playwright/test";
import { currentProfileKey, profilesKey } from "../src/profiles";
import { bank } from "../src/questions";

const button = (page: Page, name: string) =>
	page.getByRole("button", { name, exact: true });

async function enterName(page: Page, name = "Maya") {
	const prompt = page.getByRole("dialog", { name: "What is your name?" });
	if (await prompt.isVisible()) {
		await page.getByRole("textbox", { name: "Your name" }).fill(name);
		await button(page, "Let's play").click();
		await expect(prompt).toBeHidden();
	}
	const ask = page.getByRole("dialog", { name: "Are you a girl or a boy?" });
	if (await ask.isVisible()) {
		await button(page, "Girl").click();
		await expect(ask).toBeHidden();
	}
}

async function savedAdventure(page: Page) {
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

test("chooser shows six worlds and three difficulties", async ({ page }) => {
	await page.goto("/");
	await enterName(page);
	await button(page, "Choose Your Adventure").click();
	await expect(
		page.getByRole("heading", { name: "Choose Your Adventure" }),
	).toBeVisible();
	await expect(page.locator(".world-card")).toHaveCount(6);
	await expect(button(page, "Easy, Ages 3–5")).toBeVisible();
	await expect(button(page, "Medium, Ages 5–8")).toBeVisible();
	await expect(button(page, "Hard, Ages 9+")).toBeVisible();
	await expect(button(page, "Home")).toBeVisible();
	await expect(button(page, "My Garden")).toBeVisible();
	await expect(button(page, "Mute sound")).toBeVisible();
});

test("maths and hard words rounds stay in the chosen subject", async ({
	page,
}) => {
	await page.goto("/");
	await enterName(page);
	await button(page, "Choose Your Adventure").click();
	await button(page, "Maths Mountain. Counting & maths").click();
	let adventure = await savedAdventure(page);
	expect(adventure.world).toBe("maths");
	expect(
		adventure.assignments.every(
			(entry: { questionId: string }) =>
				bank.get(entry.questionId)?.subject === "maths",
		),
	).toBe(true);
	await button(page, "Home").click();
	await button(page, "Choose Your Adventure").click();
	await button(page, "Hard, Ages 9+").click();
	await button(page, "Word Wonderland. Letters & words").click();
	await page
		.getByRole("dialog", { name: "Start a new adventure?" })
		.getByRole("button", { name: "Start new", exact: true })
		.click();
	adventure = await savedAdventure(page);
	expect(adventure.mode).toBe("hard");
	expect(adventure.world).toBe("words");
	expect(adventure.assignments).toHaveLength(10);
	expect(
		adventure.assignments.every(
			(entry: { questionId: string }) =>
				bank.get(entry.questionId)?.subject === "words" &&
				bank.get(entry.questionId)?.mode === "hard",
		),
	).toBe(true);
});

for (const [width, height] of [
	[320, 568],
	[390, 844],
	[844, 390],
	[1280, 720],
] as const) {
	test(`worlds and garden stay reachable at ${width}x${height}`, async ({
		page,
	}) => {
		await page.setViewportSize({ width, height });
		await page.goto("/");
		await enterName(page);
		await button(page, "Choose Your Adventure").click();
		await expect(page.locator(".world-card")).toHaveCount(6);
		for (const name of [
			"Maths Mountain. Counting & maths",
			"Shape Island. Shapes & space",
			"Puzzle Forest. Patterns & logic",
			"Colour Valley. Colours & visual recognition",
			"Word Wonderland. Letters & words",
			"Rainbow Adventure. Mixed questions",
		]) {
			const card = button(page, name);
			await card.scrollIntoViewIfNeeded();
			await expect(card).toBeVisible();
		}
		expect(
			await page.evaluate(() => document.body.scrollWidth > innerWidth),
		).toBe(false);
		await button(page, "My Garden").click();
		const gift = page.getByRole("button", { name: "OK", exact: true });
		if (await gift.isVisible()) await gift.click();
		await expect(page.locator(".plot")).toHaveCount(8);
		for (let plot = 1; plot <= 8; plot++) {
			const spot = button(page, `Plot ${plot}, empty`);
			await spot.scrollIntoViewIfNeeded();
			await expect(spot).toBeVisible();
		}
		await button(page, "Play & earn seeds").scrollIntoViewIfNeeded();
		await expect(button(page, "Decorate")).toBeVisible();
		expect(
			await page.evaluate(() => document.body.scrollWidth > innerWidth),
		).toBe(false);
	});
}
