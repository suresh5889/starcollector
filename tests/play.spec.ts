import { expect, type Page, test } from "@playwright/test";
import type { Adventure } from "../src/game";
import { currentProfileKey, formatTime, profilesKey } from "../src/profiles";
import { bank } from "../src/questions";

const button = (page: Page, name: string) =>
	page.getByRole("button", { name, exact: true });
const saved = (page: Page): Promise<Adventure> =>
	page.evaluate(
		({ profilesKey, currentProfileKey }) => {
			const store = JSON.parse(localStorage.getItem(profilesKey) as string);
			const id = sessionStorage.getItem(currentProfileKey);
			return store.profiles.find((profile: { id: string }) => profile.id === id)
				.save.adventure;
		},
		{ profilesKey, currentProfileKey },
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

async function confirmFirstPlay(page: Page, tap = false) {
	const chooser = page.getByRole("heading", {
		name: "Choose Your Adventure",
	});
	if (await chooser.isVisible()) {
		const world = page.getByRole("button", {
			name: "Rainbow Adventure. Mixed questions",
		});
		if (tap) await world.tap();
		else await world.click();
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
			await tap("Choose Your Adventure");
			await confirmFirstPlay(page, true);
			await tap("My garden");
			await expect(
				page.getByRole("heading", { name: "My Garden" }),
			).toBeVisible();
			await expect(
				page.getByRole("button", { name: "Plot 1, empty" }),
			).toBeVisible();
			await expect(page.locator(".plot")).toHaveCount(8);
			await expect(page.locator(".seed-badge")).toContainText("1 seed");
			await tap("Home");
			await tap("Continue Rainbow Adventure · Easy");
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
					await tap("Continue Rainbow Adventure · Easy");
					await tap("Back");
					await tap(ready);
					await page.reload();
					await enterName(page);
					await tap("Continue Rainbow Adventure · Easy");
					await expect(page.locator("main h2")).toHaveText(q.prompt);
					expect((await saved(page)).assignments).toEqual(original.assignments);
					expect(
						await page
							.locator(".answer")
							.evaluateAll((bs) => bs.map((b) => b.ariaLabel)),
					).toEqual(optionOrder);
				}
				if (q.category === "counting" && q.items) {
					await expect(page.locator(".stimulus button")).toHaveCount(
						q.items.filter((item) => item !== "+").length,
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
					await tap("Continue Rainbow Adventure · Easy");
				} else {
					await tap("Continue");
				}
				if (starId === 3) {
					await tap("My garden");
					await expect(page.locator(".seed-badge")).toContainText("4 seeds");
					await expect(
						page.locator(".garden-badges .star-badge"),
					).toContainText("3 stars");
					await expect(page.locator(".plot.empty")).toHaveCount(8);
					await tap("Home");
					await tap("Continue Rainbow Adventure · Easy");
				}
			}
			await expect(page.getByRole("heading", { level: 1 })).toContainText(
				"Great job,",
			);
			await expect(page.getByRole("heading", { level: 1 })).toContainText(
				"Maya!",
			);
			await expect(page.getByAltText("Gold star")).toHaveCount(10);
			await checkLayout(page);
			await tap("My garden");
			await expect(page.locator(".seed-badge")).toContainText("11 seeds");
			await expect(page.locator(".garden-badges .star-badge")).toContainText(
				"10 stars",
			);
			await tap("Home");
			await tap("My garden");
			await expect(page.locator(".seed-badge")).toContainText("11 seeds");
			await expect(page.locator(".garden-badges .star-badge")).toContainText(
				"10 stars",
			);
			await tap("Home");
			await tap("Play again");
			const next = await saved(page);
			expect(next.collectedStarIds).toHaveLength(0);
			expect(next.assignments.map((a) => a.questionId)).not.toEqual(
				original.assignments.map((a) => a.questionId),
			);
			const firstIds = new Set(original.assignments.map((a) => a.questionId));
			expect(next.assignments.every((a) => !firstIds.has(a.questionId))).toBe(
				true,
			);
			await tap("Home");
			await tap("My garden");
			await expect(page.locator(".seed-badge")).toContainText("11 seeds");
			await expect(page.locator(".garden-badges .star-badge")).toContainText(
				"10 stars",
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
		const scope =
			(await page.locator("dialog[open]").count()) > 0
				? page.locator("dialog[open]")
				: page;
		for (let i = 0; i < 40; i++) {
			await page.keyboard.press("Tab");
			if (
				await scope
					.getByRole("button", { name, exact: true })
					.evaluate((b) => b === document.activeElement)
			) {
				await page.keyboard.press(i % 2 ? "Space" : "Enter");
				return;
			}
		}
		throw new Error(`Could not focus ${name}`);
	}
	await choose("Choose Your Adventure");
	await expect(
		page.getByRole("heading", { name: "Choose Your Adventure" }),
	).toBeVisible();
	await choose("Rainbow Adventure. Mixed questions");
	expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
	for (const a of (await saved(page)).assignments) {
		await choose(`Star ${a.starId}: Ready`);
		await choose(bank.get(a.questionId)?.correct as string);
		await choose("Continue");
	}
	await choose("My garden");
	await choose("Home");
	await expect(page.getByRole("heading", { level: 1 })).toContainText("Maya's");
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
	await button(page, "Choose Your Adventure").click();
	await confirmFirstPlay(page);
	await button(page, "Star 1: Ready").click();
	await expect(page.locator("aside")).toHaveCount(1);
	await expect(page.locator(".answer")).toHaveCount(3);
});

test("browser Back, rapid clicks and a corrupt save", async ({ page }) => {
	await page.goto("/");
	await enterName(page);
	await page.evaluate((key) => localStorage.setItem(key, "{"), profilesKey);
	await page.reload();
	await enterName(page);
	await button(page, "Choose Your Adventure").click();
	await confirmFirstPlay(page);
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
	const stored = await page.evaluate(
		({ profilesKey, currentProfileKey }) => ({
			current: sessionStorage.getItem(currentProfileKey),
			profiles: JSON.parse(localStorage.getItem(profilesKey) as string)
				.profiles,
			localName: localStorage.getItem("star-collector:player-name"),
			localGender: localStorage.getItem("star-collector:player-gender"),
		}),
		{ profilesKey, currentProfileKey },
	);
	expect(stored.profiles).toHaveLength(1);
	expect(stored.profiles[0].name).toBe("Ravi");
	expect(stored.profiles[0].gender).toBe("boy");
	expect(stored.current).toBe(stored.profiles[0].id);
	expect(stored.localName).toBeNull();
	expect(stored.localGender).toBeNull();
	const next = await context.newPage();
	await next.goto("/");
	await expect(
		next.getByRole("dialog", { name: "Who is playing?" }),
	).toBeVisible();
	await next.close();
});

test("creates two profiles, switches progress, and shows top 5 results", async ({
	page,
}) => {
	await page.goto("/");
	await enterName(page, "Maya", "Girl");
	await button(page, "Choose Your Adventure").click();
	await confirmFirstPlay(page);
	await button(page, "Star 1: Ready").click();
	const first = await saved(page);
	const q = bank.get(first.assignments[0].questionId);
	await button(page, q?.correct as string).click();
	await button(page, "Continue").click();
	await button(page, "Home").click();
	await button(page, "Profiles").click();
	await button(page, "New profile").click();
	await enterName(page, "Ravi", "Boy");
	await expect(page.getByRole("heading", { level: 1 })).toContainText("Ravi's");
	await expect(page.getByAltText("Ravi in blue overalls")).toBeVisible();
	await expect(
		page.getByRole("button", { name: "Choose Your Adventure", exact: true }),
	).toBeVisible();
	await button(page, "Profiles").click();
	await page
		.locator(".profile-list")
		.getByRole("button", { name: /^Maya/ })
		.click();
	await expect(page.getByRole("heading", { level: 1 })).toContainText("Maya's");
	await expect(page.getByAltText("Maya in sunny yellow")).toBeVisible();
	await button(page, "Continue Rainbow Adventure · Easy").click();
	expect((await saved(page)).collectedStarIds).toEqual([1]);
	const remaining = await saved(page);
	for (const { starId, questionId } of remaining.assignments) {
		if (starId === 1) continue;
		await button(page, `Star ${starId}: Ready`).click();
		await button(page, bank.get(questionId)?.correct as string).click();
		await button(page, "Continue").click();
	}
	await expect(page.getByRole("heading", { level: 1 })).toContainText(
		"Great job,",
	);
	await button(page, "Top 5").click();
	const board = page.getByRole("dialog", { name: "Top 5" });
	await expect(board).toBeVisible();
	await expect(board.getByText("Maya")).toBeVisible();
	await expect(board.getByText("1", { exact: true })).toBeVisible();
	await expect(board.getByText(/10 stars/)).toBeVisible();
	await expect(
		board.getByRole("button", { name: "Easy Top 5" }),
	).toHaveAttribute("aria-pressed", "true");
	await expect(board.locator(".score-mode")).toContainText("Easy");
	await expect(board.locator(".score-time")).toBeVisible();
	await button(page, "Close").click();
	await page.reload();
	await button(page, "Top 5").click();
	await expect(page.getByRole("dialog", { name: "Top 5" })).toContainText(
		"Maya",
	);
});

test("deletes a profile after confirmation and keeps the other profile", async ({
	page,
}) => {
	await page.goto("/");
	await enterName(page, "Maya", "Girl");
	await button(page, "Choose Your Adventure").click();
	await confirmFirstPlay(page);
	await button(page, "Star 1: Ready").click();
	const first = await saved(page);
	await button(
		page,
		bank.get(first.assignments[0].questionId)?.correct as string,
	).click();
	await button(page, "Continue").click();
	await button(page, "Home").click();
	await button(page, "Profiles").click();
	await button(page, "New profile").click();
	await enterName(page, "Ravi", "Boy");
	await expect(page.getByRole("heading", { level: 1 })).toContainText("Ravi's");
	await button(page, "Profiles").click();
	await expect(
		page.getByRole("dialog", { name: "Who is playing?" }),
	).toBeVisible();
	await button(page, "Delete Maya").click();
	const confirm = page.getByRole("dialog", { name: "Delete Maya?" });
	await expect(confirm).toBeVisible();
	await expect(confirm).toContainText("saved progress");
	await button(page, "Cancel").click();
	await expect(confirm).toBeHidden();
	await expect(
		page.locator(".profile-list").getByRole("button", { name: /^Maya/ }),
	).toBeVisible();
	await button(page, "Delete Maya").click();
	await expect(confirm).toBeVisible();
	await confirm.getByRole("button", { name: "Delete", exact: true }).click();
	await expect(confirm).toBeHidden();
	await expect(
		page.locator(".profile-list").getByRole("button", { name: /^Maya/ }),
	).toHaveCount(0);
	await expect(
		page.locator(".profile-list").getByRole("button", { name: /^Ravi/ }),
	).toBeVisible();
	const stored = await page.evaluate(
		({ profilesKey, currentProfileKey }) => ({
			current: sessionStorage.getItem(currentProfileKey),
			profiles: JSON.parse(localStorage.getItem(profilesKey) as string)
				.profiles,
		}),
		{ profilesKey, currentProfileKey },
	);
	expect(stored.profiles).toHaveLength(1);
	expect(stored.profiles[0].name).toBe("Ravi");
	expect(stored.current).toBe(stored.profiles[0].id);
	await page
		.locator(".profile-list")
		.getByRole("button", { name: /^Ravi/ })
		.click();
	await expect(page.getByRole("heading", { level: 1 })).toContainText("Ravi's");
	await expect(page.getByAltText("Ravi in blue overalls")).toBeVisible();
	await button(page, "Profiles").click();
	await button(page, "New profile").click();
	await enterName(page, "Maya", "Girl");
	await expect(page.getByRole("heading", { level: 1 })).toContainText("Maya's");
	await button(page, "Profiles").click();
	await button(page, "Delete Maya").click();
	await page
		.getByRole("dialog", { name: "Delete Maya?" })
		.getByRole("button", { name: "Delete", exact: true })
		.click();
	await expect(page.getByRole("heading", { level: 1 })).toContainText("Ravi's");
	await expect(page.getByAltText("Ravi in blue overalls")).toBeVisible();
	await button(page, "Profiles").click();
	await button(page, "Delete Ravi").click();
	await page
		.getByRole("dialog", { name: "Delete Ravi?" })
		.getByRole("button", { name: "Delete", exact: true })
		.click();
	await expect(
		page.getByRole("dialog", { name: "What is your name?" }),
	).toBeVisible();
	expect(
		await page.evaluate(
			(key) => JSON.parse(localStorage.getItem(key) as string).profiles.length,
			profilesKey,
		),
	).toBe(0);
});

test("medium uses a ten-second timer and one attempt", async ({ page }) => {
	await page.goto("/");
	await enterName(page, "Maya", "Girl");
	await button(page, "Choose Your Adventure").click();
	await button(page, "Medium, Ages 5–8").click();
	await confirmFirstPlay(page);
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
	await expect(page.locator(".prize.miss")).toContainText(
		`The correct answer is ${q.correct}.`,
	);
	expect((await saved(page)).collectedStarIds).toEqual([]);
	expect((await saved(page)).resolvedStarIds).toEqual([1]);
	await button(page, "Continue").click();
	await expect(page.locator(".node:enabled")).toHaveCount(1);
	await button(page, "Star 2: Ready").click();
	const second = bank.get((await saved(page)).assignments[1].questionId);
	await expect(page.getByRole("timer")).toHaveText(/^(10|[1-9])s$/);
	await expect(page.locator(".prize h2")).toHaveText("Time is up!", {
		timeout: 12000,
	});
	await expect(page.locator(".prize.miss")).toContainText(
		`The correct answer is ${second?.correct}.`,
	);
	expect((await saved(page)).collectedStarIds).toEqual([]);
	expect((await saved(page)).resolvedStarIds).toEqual([1, 2]);
});

test("reopening a timed question continues the remaining time", async ({
	page,
}) => {
	await page.goto("/");
	await enterName(page, "Maya", "Girl");
	await button(page, "Choose Your Adventure").click();
	await button(page, "Medium, Ages 5–8").click();
	await confirmFirstPlay(page);
	await button(page, "Star 1: Ready").click();
	await expect(page.getByRole("timer")).toHaveText("10s");
	await page.waitForTimeout(1600);
	const beforeLeave = await page.getByRole("timer").innerText();
	expect(beforeLeave).toMatch(/^[1-9]s$/);
	await button(page, "Home").click();
	await page.waitForTimeout(1200);
	await button(page, "Continue Rainbow Adventure · Medium").click();
	const afterReturn = await page.getByRole("timer").innerText();
	expect(afterReturn).toMatch(/^[1-9]s$/);
	expect(Number.parseInt(afterReturn, 10)).toBeLessThanOrEqual(
		Number.parseInt(beforeLeave, 10),
	);
	expect((await saved(page)).timerLeftMs).toBeLessThan(10000);
});

test("changing difficulty mid-round asks before replacing the adventure", async ({
	page,
}) => {
	await page.goto("/");
	await enterName(page, "Maya", "Girl");
	await button(page, "Choose Your Adventure").click();
	await confirmFirstPlay(page);
	await button(page, "Star 1: Ready").click();
	const first = await saved(page);
	await button(
		page,
		bank.get(first.assignments[0].questionId)?.correct as string,
	).click();
	await button(page, "Continue").click();
	await button(page, "Home").click();
	await button(page, "Choose Your Adventure").click();
	await button(page, "Hard, Ages 9+").click();
	await button(page, "Maths Mountain. Counting & maths").click();
	const confirm = page.getByRole("dialog", { name: "Start a new adventure?" });
	await expect(confirm).toBeVisible();
	await confirm.getByRole("button", { name: "Cancel", exact: true }).click();
	expect((await saved(page)).collectedStarIds).toEqual([1]);
	await button(page, "Maths Mountain. Counting & maths").click();
	await confirm.getByRole("button", { name: "Start new", exact: true }).click();
	const resumed = await saved(page);
	expect(resumed.mode).toBe("hard");
	expect(resumed.world).toBe("maths");
	expect(resumed.collectedStarIds).toEqual([]);
	expect(resumed.resolvedStarIds).toEqual([]);
	await expect(
		page.getByRole("button", { name: "Star 1: Ready" }),
	).toBeVisible();
	await expect(page.locator(".badge")).toContainText("0 / 10 stars");
	await button(page, "Star 1: Ready").click();
	await expect(page.getByRole("timer")).toBeVisible();
	const question = bank.get((await saved(page)).assignments[0].questionId);
	expect(question?.mode).toBe("hard");
	expect(question?.subject).toBe("maths");
});

test("celebration wait is excluded from the recorded completion time", async ({
	page,
}) => {
	await page.goto("/");
	await enterName(page, "Maya", "Girl");
	await button(page, "Choose Your Adventure").click();
	await confirmFirstPlay(page);
	const adventure = await saved(page);
	for (const { starId, questionId } of adventure.assignments) {
		await button(page, `Star ${starId}: Ready`).click();
		await button(page, bank.get(questionId)?.correct as string).click();
		if (starId < adventure.assignments.length)
			await button(page, "Continue").click();
	}
	const answered = await saved(page);
	expect(answered.finishedAt).toEqual(expect.any(Number));
	expect(answered.startedAt).toEqual(expect.any(Number));
	const playedMs =
		(answered.finishedAt as number) - (answered.startedAt as number);
	await page.waitForTimeout(2500);
	await button(page, "Continue").click();
	await expect(page.getByRole("heading", { level: 1 })).toContainText(
		"Great job,",
	);
	await page.waitForTimeout(1500);
	await button(page, "Top 5").click();
	const board = page.getByRole("dialog", { name: "Top 5" });
	await expect(board).toBeVisible();
	const shown = await board.locator(".score-time").innerText();
	const recorded = await page.evaluate(() => {
		const results = JSON.parse(
			localStorage.getItem("star-collector:results") as string,
		) as { timeMs: number }[];
		return results[0]?.timeMs ?? -1;
	});
	expect(recorded).toBe(playedMs);
	expect(shown).toBe(formatTime(recorded));
});

test("chooser opens from welcome, and finishing keeps the same world", async ({
	page,
}) => {
	await page.goto("/");
	await enterName(page, "Maya", "Girl");
	await button(page, "Choose Your Adventure").click();
	await expect(
		page.getByRole("heading", { name: "Choose Your Adventure" }),
	).toBeVisible();
	await button(page, "Home").click();
	await expect(page.getByRole("heading", { level: 1 })).toContainText("Maya's");
	await button(page, "Choose Your Adventure").click();
	await confirmFirstPlay(page);
	const adventure = await saved(page);
	expect(adventure.mode).toBe("easy");
	expect(adventure.world).toBe("rainbow");
	for (const { starId, questionId } of adventure.assignments) {
		await button(page, `Star ${starId}: Ready`).click();
		await button(page, bank.get(questionId)?.correct as string).click();
		await button(page, "Continue").click();
	}
	await expect(page.getByRole("heading", { level: 1 })).toContainText(
		"Great job,",
	);
	await expect(button(page, "Choose Another Adventure")).toBeVisible();
	await expect(button(page, "Play again")).toBeVisible();
	await button(page, "Play again").click();
	const next = await saved(page);
	expect(next.mode).toBe("easy");
	expect(next.world).toBe("rainbow");
	expect(next.collectedStarIds).toEqual([]);
	expect(next.resolvedStarIds).toEqual([]);
	await expect(
		page.getByRole("button", { name: "Star 1: Ready" }),
	).toBeVisible();
});

test("easy read-aloud is optional, off by default, and speaks the question", async ({
	page,
}) => {
	await page.addInitScript(() => {
		const spoken: string[] = [];
		(window as Window & { __spoken?: string[] }).__spoken = spoken;
		const speak = window.speechSynthesis.speak.bind(window.speechSynthesis);
		window.speechSynthesis.speak = (utterance) => {
			spoken.push(utterance.text);
			speak(utterance);
		};
	});
	await page.goto("/");
	await enterName(page, "Maya", "Girl");
	await button(page, "Choose Your Adventure").click();
	await confirmFirstPlay(page);
	await button(page, "Star 1: Ready").click();
	const prompt = await page.locator(".question h2").innerText();
	const toggle = button(page, "Read aloud");
	await expect(toggle).toBeVisible();
	await expect(toggle).toHaveAttribute("aria-pressed", "false");
	expect(
		await page.evaluate(
			() => (window as Window & { __spoken?: string[] }).__spoken ?? [],
		),
	).toEqual([]);
	await toggle.click();
	await expect(toggle).toHaveAttribute("aria-pressed", "true");
	await expect
		.poll(() =>
			page.evaluate(
				() => (window as Window & { __spoken?: string[] }).__spoken ?? [],
			),
		)
		.toContain(prompt);
	const choices = (await saved(page)).assignments[0].optionOrder;
	await expect
		.poll(() =>
			page.evaluate(
				() => (window as Window & { __spoken?: string[] }).__spoken ?? [],
			),
		)
		.toEqual(expect.arrayContaining([prompt, ...choices]));
	await toggle.click();
	await expect(toggle).toHaveAttribute("aria-pressed", "false");
	await button(page, "Home").click();
	await button(page, "Continue Rainbow Adventure · Easy").click();
	await expect(button(page, "Read aloud")).toHaveAttribute(
		"aria-pressed",
		"false",
	);
});

test("hard uses a ten-second timer without read-aloud", async ({ page }) => {
	await page.goto("/");
	await enterName(page, "Maya", "Girl");
	await button(page, "Choose Your Adventure").click();
	await button(page, "Hard, Ages 9+").click();
	await confirmFirstPlay(page);
	await button(page, "Star 1: Ready").click();
	await expect(page.getByRole("timer")).toHaveText("10s");
	await expect(button(page, "Read aloud")).toHaveCount(0);
});

test("easy explains the correct answer and still allows a retry", async ({
	page,
}) => {
	await page.goto("/");
	await enterName(page, "Maya", "Girl");
	await button(page, "Choose Your Adventure").click();
	await confirmFirstPlay(page);
	await button(page, "Star 1: Ready").click();
	const adventure = await saved(page);
	const q = bank.get(adventure.assignments[0].questionId);
	if (!q) throw new Error("missing question");
	const wrong = adventure.assignments[0].optionOrder.find(
		(option) => option !== q.correct,
	) as string;
	await button(page, wrong).click();
	await expect(page.locator(".feedback")).toContainText(
		`The correct answer is ${q.correct}.`,
	);
	await expect(page.locator(".feedback")).toContainText(q.hint);
	expect((await saved(page)).resolvedStarIds).toEqual([]);
	await button(page, q.correct).click();
	await expect(page.locator(".prize h2")).toHaveText("Wonderful!");
});

test("top 5 keeps a separate board for each difficulty", async ({ page }) => {
	await page.goto("/");
	await enterName(page, "Maya", "Girl");
	await page.evaluate(() => {
		localStorage.setItem(
			"star-collector:results",
			JSON.stringify([
				{
					id: "easy-1",
					profileId: "p",
					name: "Maya",
					score: 5,
					timeMs: 20000,
					mode: "easy",
					finishedAt: 1,
				},
				{
					id: "hard-1",
					profileId: "p",
					name: "Maya",
					score: 3,
					timeMs: 15000,
					mode: "hard",
					finishedAt: 2,
				},
			]),
		);
	});
	await page.reload();
	await enterName(page);
	await button(page, "Top 5").click();
	const board = page.getByRole("dialog", { name: "Top 5" });
	await expect(board.getByRole("button", { name: "Easy Top 5" })).toBeVisible();
	await expect(board.getByText(/5 stars/)).toBeVisible();
	await expect(board.getByText(/3 stars/)).toHaveCount(0);
	await board.getByRole("button", { name: "Hard Top 5" }).click();
	await expect(board.getByText(/3 stars/)).toBeVisible();
	await expect(board.getByText(/5 stars/)).toHaveCount(0);
	await board.getByRole("button", { name: "Medium Top 5" }).click();
	await expect(board).toContainText(
		"Complete a Medium Rainbow Adventure to record a score.",
	);
});
