import { expect, type Page, test } from "@playwright/test";
import type { Adventure } from "../src/game";
import { currentProfileKey, profilesKey } from "../src/profiles";
import { bank } from "../src/questions";

// Observe real Web Audio nodes without replacing the sound engine or its output.
declare global {
	interface Window {
		meter: {
			notes: { at: number; hz: number }[];
			loops: number[];
			state: () => string;
			peak: () => number;
		};
	}
}

test.beforeEach(async ({ page }) => {
	await page.addInitScript(() => {
		const notes: { at: number; hz: number }[] = [];
		const loops: number[] = [];
		let analyser: AnalyserNode | undefined;
		window.meter = {
			notes,
			loops,
			state: () => analyser?.context.state ?? "idle",
			peak: () => {
				if (!analyser) return 0;
				const data = new Float32Array(analyser.fftSize);
				analyser.getFloatTimeDomainData(data);
				return Math.max(...data);
			},
		};
		const nativeConnect = AudioNode.prototype.connect;
		AudioNode.prototype.connect = new Proxy(nativeConnect, {
			apply(target, node: AudioNode, args) {
				if (
					node.context instanceof AudioContext &&
					args[0] === node.context.destination
				) {
					analyser = node.context.createAnalyser();
					analyser.fftSize = 8192;
					Reflect.apply(target, node, [analyser]);
				}
				return Reflect.apply(target, node, args);
			},
		});
		const start = OscillatorNode.prototype.start;
		OscillatorNode.prototype.start = function (at = 0) {
			if (this.context instanceof AudioContext)
				notes.push({ at, hz: this.frequency.value });
			start.call(this, at);
		};
		const play = AudioBufferSourceNode.prototype.start;
		AudioBufferSourceNode.prototype.start = function (...args) {
			if (this.loop && this.buffer) loops.push(this.buffer.duration);
			play.apply(this, args);
		};
	});
	await page.goto("/");
});

async function enterName(page: Page, name = "Maya") {
	const prompt = page.getByRole("dialog", { name: "What is your name?" });
	if (await prompt.isVisible()) {
		await page.getByRole("textbox", { name: "Your name" }).fill(name);
		await page.getByRole("button", { name: "Let's play", exact: true }).click();
		await expect(prompt).toBeHidden();
	}
	const ask = page.getByRole("dialog", { name: "Are you a girl or a boy?" });
	if (await ask.isVisible()) {
		await page.getByRole("button", { name: "Girl", exact: true }).click();
		await expect(ask).toBeHidden();
	}
}

async function confirmFirstPlay(page: Page) {
	const dialog = page.getByRole("dialog", { name: "Ready to play?" });
	await expect(dialog).toBeVisible();
	await dialog.getByRole("button", { name: "Play", exact: true }).click();
	await expect(dialog).toBeHidden();
}

function state(page: Page) {
	return page.evaluate(() => window.meter.state());
}

test("each activation sounds once; cues follow the game transitions", async ({
	page,
}) => {
	expect(await state(page)).toBe("idle");
	const press = async (name: string, pitches: number[] = []) => {
		await page.getByRole("button", { name, exact: true }).click();
		const notes = await page.evaluate(() => window.meter.notes.splice(0));
		// One short tap, followed by two oscillator partials per bell.
		expect(notes.length, name).toBe(1 + 2 * pitches.length);
		if (pitches.length) {
			expect(notes[1].at - notes[0].at).toBeGreaterThanOrEqual(0.05);
			expect(notes[1].at - notes[0].at).toBeLessThan(0.2);
			expect(
				notes
					.slice(1)
					.filter((_, i) => i % 2 === 0)
					.map((n) => Math.round(69 + 12 * Math.log2(n.hz / 440))),
			).toEqual(pitches);
		}
	};
	await enterName(page);
	await page.evaluate(() => window.meter.notes.splice(0));
	await press("Easy, Ages 3–5");
	const opening = [60, 64, 67, 74, 67];
	await press("Play");
	await page
		.getByRole("dialog", { name: "Ready to play?" })
		.getByRole("button", { name: "Play", exact: true })
		.click();
	const startNotes = await page.evaluate(() => window.meter.notes.splice(0));
	expect(startNotes.length, "Play").toBe(1 + 2 * opening.length);
	expect(startNotes[1].at - startNotes[0].at).toBeGreaterThanOrEqual(0.05);
	expect(startNotes[1].at - startNotes[0].at).toBeLessThan(0.2);
	expect(
		startNotes
			.slice(1)
			.filter((_, i) => i % 2 === 0)
			.map((n) => Math.round(69 + 12 * Math.log2(n.hz / 440))),
	).toEqual(opening);
	await expect
		.poll(() => page.evaluate(() => window.meter.peak()))
		.toBeGreaterThan(0.09);
	const game: Adventure = await page.evaluate(
		({ profilesKey, currentProfileKey }) => {
			const store = JSON.parse(localStorage.getItem(profilesKey) as string);
			const id = sessionStorage.getItem(currentProfileKey);
			return store.profiles.find((profile: { id: string }) => profile.id === id)
				.save.adventure;
		},
		{ profilesKey, currentProfileKey },
	);
	for (const { starId, questionId, optionOrder } of game.assignments) {
		const q = bank.get(questionId);
		if (!q) throw new Error(questionId);
		await press(`Star ${starId}: Ready`);
		if (starId === 1) {
			const wrong = optionOrder.find((o) => o !== q.correct) as string;
			await press(wrong, [64, 62, 67]);
			await press(wrong, [64, 62, 67]);
		}
		await press(q.correct, [76, 79, 84]);
		await press(
			"Continue",
			starId === 5 ? [60, 67, 72, 76, 79, 65, 77, 67, 79, 60, 76, 84, 79] : [],
		);
	}
	await press("My garden");
	await press("Home");
	await press("Play again");
	await press("Cancel");
	await press("Play again");
	await page
		.getByRole("dialog")
		.getByRole("button", { name: "Play again" })
		.click();
	expect(await page.evaluate(() => window.meter.notes.length)).toBe(
		1 + 2 * opening.length,
	);
	expect(await page.evaluate(() => window.meter.loops)).toEqual([30.72]);
});

test("mute persists; music resumes once, and never plays while hidden", async ({
	page,
}) => {
	await enterName(page);
	const toggle = page.getByRole("button", { name: "Mute sound" });
	await toggle.press("Space");
	await expect(toggle).toHaveAttribute("aria-pressed", "true");
	await page.reload();
	await enterName(page);
	await expect(toggle).toHaveAttribute("aria-pressed", "true");
	await page.getByRole("button", { name: "Play", exact: true }).press("Enter");
	await confirmFirstPlay(page);
	expect(await state(page)).toBe("idle");
	await toggle.press("Enter");
	await expect.poll(() => state(page)).toBe("running");
	await expect
		.poll(() => page.evaluate(() => window.meter.loops))
		.toEqual([30.72]);
	await expect
		.poll(() => page.evaluate(() => window.meter.peak()))
		.toBeGreaterThan(0.025);
	const hide = async (value: boolean) => {
		await page.evaluate((hidden) => {
			Object.defineProperty(document, "hidden", {
				value: hidden,
				configurable: true,
			});
			document.dispatchEvent(new Event("visibilitychange"));
		}, value);
	};
	await hide(true);
	await expect.poll(() => state(page)).toBe("suspended");
	await hide(false);
	await expect.poll(() => state(page)).toBe("running");
	await toggle.click();
	await expect.poll(() => state(page)).toBe("suspended");
	await hide(true);
	await hide(false);
	await page.getByRole("button", { name: "My garden" }).click();
	expect(await state(page)).toBe("suspended");
	expect(await page.evaluate(() => window.meter.notes.length)).toBe(1);
	await toggle.click();
	await expect.poll(() => state(page)).toBe("running");
	expect(await page.evaluate(() => window.meter.loops)).toEqual([30.72]);
});
