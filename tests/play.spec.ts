import { expect, type Page, test } from "@playwright/test";
import { type Adventure, storageKey } from "../src/game";
import { bank } from "../src/questions";

const button = (page: Page, name: string) =>
	page.getByRole("button", { name, exact: true });
const saved = (page: Page): Promise<Adventure> =>
	page.evaluate(
		(key) => JSON.parse(localStorage.getItem(key) as string).adventure,
		storageKey,
	);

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

async function checkLayout(page: Page) {
	const problems = await page.evaluate(async () => {
		await document.fonts.ready;
		const issues: string[] = [];
		if (document.body.scrollWidth > innerWidth)
			issues.push("horizontal overflow");
		const root = document.querySelector("dialog[open]") ?? document;
		for (const image of root.querySelectorAll("img")) {
			if (image.getBoundingClientRect().width > 0 && !image.naturalWidth)
				issues.push(`Missing image: ${image.alt}`);
		}
		for (const b of root.querySelectorAll("button")) {
			const { x, y, width, height, right, bottom } = b.getBoundingClientRect();
			if (!width) continue;
			const label = b.ariaLabel ?? b.textContent;
			if (
				width < 47.99 ||
				height < 47.99 ||
				x < 0 ||
				y < 0 ||
				right > innerWidth ||
				bottom > innerHeight
			)
				issues.push(`${label} at ${x}, ${y} size ${width} x ${height}`);
			if (!b.contains(document.elementFromPoint(x + width / 2, y + height / 2)))
				issues.push(`${label} obscured`);
		}
		return issues;
	});
	expect(problems).toEqual([]);
}

for (const [width, height] of [
	[320, 568],
	[390, 844],
	[568, 320],
	[844, 390],
	[768, 1024],
	[1024, 768],
	[1440, 900],
]) {
	test.describe(`${width} × ${height}`, () => {
		test.use({
			viewport: { width, height },
			hasTouch: true,
			isMobile: width < 1200,
		});
		test("play by touch, restore, finish and replay", async ({ page }) => {
			const tap = async (name: string) => button(page, name).tap();
			const errors: string[] = [];
			page.on("pageerror", (err) => errors.push(err.message));
			page.on("request", (req) => {
				if (!req.isNavigationRequest()) errors.push(req.url());
			});
			await page.goto("/");
			await expect(
				page.getByRole("dialog", { name: "What is your name?" }),
			).toBeVisible();
			await expect(page.getByText("Nila", { exact: true })).toHaveCount(0);
			await checkLayout(page);
			await enterName(page);
			await checkLayout(page);
			await expect(page.getByRole("heading", { level: 1 })).toContainText(
				"Maya's",
			);
			await expect(page.getByAltText("Maya in sunny yellow")).toBeVisible();
			await page.reload();
			await expect(
				page.getByRole("dialog", { name: "What is your name?" }),
			).toHaveCount(0);
			await expect(
				page.getByRole("dialog", { name: "Are you a girl or a boy?" }),
			).toHaveCount(0);
			await expect(page.getByAltText("Maya in sunny yellow")).toBeVisible();
			await tap("Play");
			await tap("My garden");
			await expect(page.locator(".bed .bloom")).toHaveCount(0);
			await tap("Back");
			const original = await saved(page);
			for (const { starId, questionId, optionOrder } of original.assignments) {
				const q = bank.get(questionId);
				if (!q) throw new Error(questionId);
				await expect(page.locator(".node:enabled")).toHaveCount(1);
				await expect(page.locator(".node .bloom")).toHaveCount(starId - 1);
				await checkLayout(page);
				const ready = `Star ${starId}: Ready`;
				await tap(ready);
				await expect(page.locator("main h2")).toBeFocused();
				await checkLayout(page);
				if (starId === 1) {
					await tap("Home");
					await tap("Continue");
					await tap("Back");
					await tap(ready);
					await page.reload();
					await enterName(page);
					await tap("Continue");
					await expect(page.locator("main h2")).toHaveText(q.prompt);
					expect((await saved(page)).assignments).toEqual(original.assignments);
					expect(
						await page
							.locator(".answer")
							.evaluateAll((bs) => bs.map((b) => b.ariaLabel)),
					).toEqual(optionOrder);
				}
				if (q.category === "counting") {
					await expect(page.locator(".stimulus button")).toHaveCount(
						Number(q.correct),
					);
					await page.locator(".stimulus button").first().tap();
					await expect(page.locator(".stimulus small")).toHaveText("1");
				}
				await tap(optionOrder.find((o) => o !== q.correct) as string);
				await expect(page.locator(".feedback")).toContainText(q.hint);
				expect((await saved(page)).collectedStarIds).toHaveLength(starId - 1);
				await checkLayout(page);
				await tap(q.correct);
				await expect(page.locator(".prize h2")).toHaveText("Wonderful!");
				await checkLayout(page);
				expect((await saved(page)).collectedStarIds).toHaveLength(starId);
				if (starId === 2) {
					await page.reload();
					await enterName(page);
				}
				await tap("Continue");
				if (starId === 3) {
					await tap("My garden");
					await checkLayout(page);
					await expect(page.locator(".bed .bloom")).toHaveCount(3);
					await tap("Back");
				}
			}
			await expect(page.getByRole("heading", { level: 1 })).toContainText(
				"Great job,",
			);
			await expect(page.getByRole("heading", { level: 1 })).toContainText(
				"Maya!",
			);
			await expect(page.getByAltText("Gold star")).toHaveCount(5);
			await checkLayout(page);
			await tap("My garden");
			await expect(page.locator(".bed .bloom")).toHaveCount(5);
			await tap("Back");
			await tap("Play again");
			await checkLayout(page);
			await tap("Cancel");
			expect((await saved(page)).collectedStarIds).toHaveLength(5);
			await page.reload();
			await enterName(page);
			await tap("Play again");
			await page
				.getByRole("dialog")
				.getByRole("button", { name: "Play again" })
				.tap();
			const next = await saved(page);
			expect(next.collectedStarIds).toHaveLength(0);
			expect(next.assignments.map((a) => a.questionId)).not.toEqual(
				original.assignments.map((a) => a.questionId),
			);
			await expect(page.getByAltText("Maya in sunny yellow")).toBeVisible();
			expect(errors).toEqual([]);
		});
	});
}

test("keyboard only and reduced motion", async ({ page }) => {
	await page.goto("/");
	await enterName(page);
	async function choose(name: string) {
		for (let i = 0; i < 12; i++) {
			await page.keyboard.press("Tab");
			if (
				await button(page, name).evaluate((b) => b === document.activeElement)
			) {
				await page.keyboard.press(i % 2 ? "Space" : "Enter");
				return;
			}
		}
		throw new Error(`Could not focus ${name}`);
	}
	await choose("Play");
	expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
	for (const a of (await saved(page)).assignments) {
		await choose(`Star ${a.starId}: Ready`);
		await choose(bank.get(a.questionId)?.correct as string);
		await choose("Continue");
	}
	await choose("My garden");
	await choose("Back");
	await expect(page.getByRole("heading", { level: 1 })).toContainText("Maya!");
});

test("read/write failures leave an in-memory game and one notice", async ({
	page,
}) => {
	await page.addInitScript(() => {
		Storage.prototype.setItem = Storage.prototype.getItem = () => {
			throw new Error("blocked");
		};
	});
	await page.goto("/");
	await enterName(page);
	await button(page, "Play").click();
	await button(page, "Star 1: Ready").click();
	await expect(page.locator("aside")).toHaveCount(1);
	await expect(page.locator(".answer")).toHaveCount(3);
});

test("browser Back, rapid clicks and a corrupt save", async ({ page }) => {
	await page.goto("/");
	await enterName(page);
	await page.evaluate((key) => localStorage.setItem(key, "{"), storageKey);
	await page.reload();
	await enterName(page);
	await button(page, "Play").click();
	await button(page, "Star 1: Ready").click();
	const a = await saved(page);
	await page.goBack();
	await button(page, "Star 1: Ready").click();
	expect(await saved(page)).toEqual(a);
	const q = bank.get(a.assignments[0].questionId);
	await button(page, q?.correct as string).evaluate((b) => {
		for (let i = 0; i < 10; i++) (b as HTMLButtonElement).click();
	});
	expect((await saved(page)).collectedStarIds).toEqual([1]);
});

test("asks for a name once per session and never defaults to Nila", async ({
	page,
	context,
}) => {
	await page.goto("/");
	await expect(
		page.getByRole("dialog", { name: "What is your name?" }),
	).toBeVisible();
	await expect(page.getByRole("textbox", { name: "Your name" })).toHaveValue(
		"",
	);
	await enterName(page, "Ravi", "Boy");
	await expect(page.getByRole("heading", { level: 1 })).toContainText("Ravi's");
	await expect(page.getByAltText("Ravi in blue overalls")).toBeVisible();
	await page.reload();
	await expect(
		page.getByRole("dialog", { name: "What is your name?" }),
	).toHaveCount(0);
	await expect(
		page.getByRole("dialog", { name: "Are you a girl or a boy?" }),
	).toHaveCount(0);
	await expect(page.getByRole("heading", { level: 1 })).toContainText("Ravi's");
	await expect(page.getByAltText("Ravi in blue overalls")).toBeVisible();
	const stored = await page.evaluate(() => ({
		name: sessionStorage.getItem("star-collector:player-name"),
		gender: sessionStorage.getItem("star-collector:player-gender"),
		localName: localStorage.getItem("star-collector:player-name"),
		localGender: localStorage.getItem("star-collector:player-gender"),
	}));
	expect(stored).toEqual({
		name: "Ravi",
		gender: "boy",
		localName: null,
		localGender: null,
	});
	const next = await context.newPage();
	await next.goto("/");
	await expect(
		next.getByRole("dialog", { name: "What is your name?" }),
	).toBeVisible();
	await next.close();
});

test("medium uses a five-second timer and one attempt", async ({ page }) => {
	await page.goto("/");
	await enterName(page, "Maya", "Girl");
	await button(page, "Medium, Ages 5–8").click();
	await button(page, "Play").click();
	await button(page, "Star 1: Ready").click();
	await expect(page.getByRole("timer")).toBeVisible();
	const adventure = await saved(page);
	const q = bank.get(adventure.assignments[0].questionId);
	if (!q) throw new Error("missing question");
	expect(q.mode).toBe("medium");
	const wrong = adventure.assignments[0].optionOrder.find(
		(o) => o !== q.correct,
	) as string;
	await button(page, wrong).click();
	await expect(page.locator(".prize h2")).toHaveText("Nice try!");
	expect((await saved(page)).collectedStarIds).toEqual([]);
	expect((await saved(page)).resolvedStarIds).toEqual([1]);
	await button(page, "Continue").click();
	await expect(page.locator(".node:enabled")).toHaveCount(1);
	await button(page, "Star 2: Ready").click();
	await expect(page.getByRole("timer")).toHaveText(/^[1-5]s$/);
	await expect(page.locator(".prize h2")).toHaveText("Time is up!", {
		timeout: 7000,
	});
	expect((await saved(page)).collectedStarIds).toEqual([]);
	expect((await saved(page)).resolvedStarIds).toEqual([1, 2]);
});
