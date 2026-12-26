import { expect, test } from "vitest";
import {
	createAdventure,
	historyFromIds,
	nextShownHistory,
	restore,
} from "../src/game";
import {
	applyStarReward,
	emptyGarden,
	grantStarterGift,
	seedForWorld,
} from "../src/garden";
import { restoreResults, restoreStore, topResults } from "../src/profiles";
import {
	bank,
	modes,
	questions,
	subjectPool,
	subjects,
	validateBank,
} from "../src/questions";

test("bank audit keeps original IDs and fills every subject pool", () => {
	expect(validateBank()).toEqual([]);
	expect(questions.filter((q) => !q.id.startsWith("HW"))).toHaveLength(600);
	expect(bank.get("P03")?.subject).toBe("words");
	expect(bank.get("P01")?.subject).toBe("logic");
	expect(bank.get("HP07")?.subject).toBe("maths");
	expect(bank.get("HP18")?.subject).toBe("words");
	for (const mode of modes) {
		for (const subject of subjects) {
			expect(subjectPool(mode, subject).length).toBeGreaterThanOrEqual(15);
		}
	}
});

test("subject and rainbow rounds stay inside the chosen pools", () => {
	for (const mode of modes) {
		const maths = createAdventure(null, mode, [], "maths");
		expect(maths.assignments).toHaveLength(10);
		expect(
			maths.assignments.every((entry) => {
				const question = bank.get(entry.questionId);
				return question?.mode === mode && question.subject === "maths";
			}),
		).toBe(true);
		const words = createAdventure(null, "hard", [], "words");
		expect(
			words.assignments.every(
				(entry) => bank.get(entry.questionId)?.subject === "words",
			),
		).toBe(true);
		const rainbow = createAdventure(null, mode, [], "rainbow");
		expect(rainbow.assignments).toHaveLength(10);
		expect(
			new Set(
				rainbow.assignments.map((entry) => bank.get(entry.questionId)?.subject),
			),
		).toEqual(new Set(subjects));
		for (const subject of subjects)
			expect(
				rainbow.assignments.filter(
					(entry) => bank.get(entry.questionId)?.subject === subject,
				),
			).toHaveLength(2);
	}
});

test("every world can fill a ten-question round from unused or cycled questions", () => {
	for (const mode of modes) {
		for (const subject of subjects) {
			expect(subjectPool(mode, subject).length).toBeGreaterThanOrEqual(10);
			const freshRound = createAdventure(null, mode, [], subject);
			expect(freshRound.assignments).toHaveLength(10);
			expect(
				new Set(freshRound.assignments.map((entry) => entry.questionId)).size,
			).toBe(10);
			const exhausted = subjectPool(mode, subject).map(
				(question) => question.id,
			);
			const cycled = createAdventure(null, mode, exhausted, subject);
			expect(cycled.assignments).toHaveLength(10);
			expect(
				new Set(cycled.assignments.map((entry) => entry.questionId)).size,
			).toBe(10);
		}
		const rainbow = createAdventure(null, mode, [], "rainbow");
		expect(rainbow.assignments).toHaveLength(10);
		const allShown = subjects.flatMap((subject) =>
			subjectPool(mode, subject).map((question) => question.id),
		);
		const rainbowCycled = createAdventure(null, mode, allShown, "rainbow");
		expect(rainbowCycled.assignments).toHaveLength(10);
		for (const subject of subjects)
			expect(
				rainbowCycled.assignments.filter(
					(entry) => bank.get(entry.questionId)?.subject === subject,
				),
			).toHaveLength(2);
	}
});

test("subject and rainbow rounds share shown history", () => {
	let history = historyFromIds([]);
	const first = createAdventure(null, "easy", history, "maths");
	history = nextShownHistory(
		"easy",
		history,
		first.assignments.map((entry) => entry.questionId),
	);
	const rainbow = createAdventure(first, "easy", history, "rainbow");
	const mathsId = rainbow.assignments.find(
		(entry) => bank.get(entry.questionId)?.subject === "maths",
	)?.questionId;
	expect(first.assignments.some((entry) => entry.questionId === mathsId)).toBe(
		false,
	);
});

test("legacy mixed adventures restore without reshuffling", () => {
	const adventure = createAdventure(null, "easy", [], "rainbow");
	const legacy = {
		...adventure,
		world: undefined,
		legacyMixed: undefined,
	};
	const restored = restore(
		JSON.stringify({
			schemaVersion: 2,
			characterId: "nila",
			adventure: {
				...legacy,
				assignments: adventure.assignments,
			},
		}),
	);
	expect(restored.adventure?.legacyMixed).toBe(true);
	expect(restored.adventure?.world).toBe("rainbow");
	expect(restored.adventure?.assignments).toEqual(adventure.assignments);
});

test("old results without a world become Rainbow Adventure", () => {
	const results = restoreResults(
		JSON.stringify([
			{
				id: "old",
				profileId: "p",
				name: "Maya",
				score: 4,
				timeMs: 12000,
				mode: "easy",
				finishedAt: 1,
			},
		]),
	);
	expect(results[0]?.world).toBe("rainbow");
	expect(topResults(results, 5, "easy", "maths")).toEqual([]);
	expect(topResults(results, 5, "easy", "rainbow")).toHaveLength(1);
});

test("legacy shown IDs migrate into subject histories", () => {
	const store = restoreStore(
		JSON.stringify({
			schemaVersion: 2,
			profiles: [
				{
					id: "p1",
					name: "Maya",
					gender: "girl",
					save: { schemaVersion: 2, characterId: "nila", adventure: null },
					shown: { easy: ["C01", "P03", "N01"], medium: [], hard: [] },
				},
			],
		}),
	);
	expect(store.profiles[0]?.shown.easy.colours).toContain("C01");
	expect(store.profiles[0]?.shown.easy.words).toContain("P03");
	expect(store.profiles[0]?.shown.easy.maths).toContain("N01");
});

test("starter gift is granted once on a pristine garden", () => {
	const first = grantStarterGift(emptyGarden());
	expect(first.granted).toBe(true);
	expect(first.garden.seeds.rose).toBe(1);
	expect(first.garden.stars).toBe(0);
	const again = grantStarterGift(first.garden);
	expect(again.granted).toBe(false);
	expect(again.garden.seeds.rose).toBe(1);
});

test("themed seed rewards follow the world mapping", () => {
	expect(seedForWorld("maths", 0)).toBe("sunflower");
	expect(seedForWorld("shapes", 0)).toBe("daisy");
	expect(seedForWorld("logic", 0)).toBe("rose");
	expect(seedForWorld("words", 0)).toBe("daisy");
	expect(seedForWorld("colours", 0)).toBe("rose");
	expect(seedForWorld("rainbow", 1)).toBe("daisy");
	const maths = applyStarReward(emptyGarden(), "round-m", 1, "maths");
	expect(maths.awarded).toBe("sunflower");
	expect(maths.garden.newRewards).toBe(1);
});
