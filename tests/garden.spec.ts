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
	const dialog = page.getByRole("dialog", { name: "Ready to play?" });
	await expect(dialog).toBeVisible();
	await dialog.getByRole("button", { name: "Play", exact: true }).click();
	await expect(dialog).toBeHidden();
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

test("new player can open an empty garden, earn a seed, plant and water", async ({
	page,
}) => {
	await page.goto("/");
	await enterName(page, "Maya", "Girl");
	await button(page, "My garden").click();
	await expect(page.getByRole("heading", { name: "My Garden" })).toBeVisible();
	await expect(page.locator(".plot")).toHaveCount(8);
	await expect(page.locator(".seed-badge")).toContainText("0 seeds");
	await expect(page.locator(".garden-badges .badge").nth(1)).toContainText(
		"0 stars",
	);
	await expect(button(page, "Play & earn seeds")).toBeVisible();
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
	expect(garden.patches[0].plots[1].stage).toBe("bloomed");
});

test("two profiles keep separate gardens across a switch", async ({ page }) => {
	await page.goto("/");
	await enterName(page, "Maya", "Girl");
	await button(page, "Play").click();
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
	await expect(page.locator(".seed-badge")).toContainText("0 seeds");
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
	await expect(page.locator(".garden-badges .badge").nth(1)).toContainText(
		"1 star",
	);
});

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
	await expect(page.locator(".garden-badges .badge").nth(1)).toContainText(
		"3 stars",
	);
	await expect(page.locator(".seed-badge")).toContainText("0 seeds");
	await expect(page.locator(".plot.bloomed")).toHaveCount(3);
	await page.reload();
	await enterName(page);
	await button(page, "My garden").click();
	await expect(page.locator(".plot.bloomed")).toHaveCount(3);
	await expect(page.locator(".garden-badges .badge").nth(1)).toContainText(
		"3 stars",
	);
});
