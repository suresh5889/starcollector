import { expect, test } from "vitest";
import { createAdventure, restore } from "../src/game";
import { emptyGarden, gardenInstruction } from "../src/garden";
import { isColourName } from "../src/Pictures";
import { bank, questions, subjectPool } from "../src/questions";

test("HW12 is a hard Word Wonderland question", () => {
	expect(bank.get("HW12")?.subject).toBe("words");
	expect(bank.get("HW12")?.prompt).toBe("Which word has a silent letter?");
	expect(
		subjectPool("hard", "words").some((question) => question.id === "HW12"),
	).toBe(true);
	expect(
		subjectPool("hard", "logic").some((question) => question.id === "HW12"),
	).toBe(false);
});

test("rewritten prompts keep IDs, options and a unique intended answer", () => {
	const expected = {
		ES15: "Which shape has four equal sides?",
		MC01: "Which flower is pink?",
		MC02: "Which butterfly is green?",
		MC15: "Which sun is blue?",
		MS22: "Which shape has four straight sides?",
		HN17: "Which place is the digit 5 in, in 352?",
	} as const;
	for (const [id, prompt] of Object.entries(expected)) {
		const question = bank.get(id);
		expect(question?.prompt).toBe(prompt);
		expect(question?.options).toContain(question?.correct);
		expect(new Set(question?.options).size).toBe(3);
	}
	expect(bank.get("ES15")?.correct).toBe("Square");
	expect(bank.get("MC01")?.correct).toBe("Pink flower");
	expect(bank.get("HN17")?.correct).toBe("Tens");
});

test("saved logic and rainbow rounds that still contain HW12 restore", () => {
	const logic = createAdventure(null, "hard", [], "logic");
	const withHw12 = {
		...logic,
		assignments: logic.assignments.map((assignment, index) =>
			index === 0
				? {
						...assignment,
						questionId: "HW12",
						optionOrder: [...(bank.get("HW12")?.options ?? [])],
					}
				: assignment,
		),
	};
	const restoredLogic = restore(
		JSON.stringify({
			schemaVersion: 2,
			characterId: "nila",
			adventure: withHw12,
		}),
	);
	expect(restoredLogic.adventure?.world).toBe("logic");
	expect(restoredLogic.adventure?.assignments[0]?.questionId).toBe("HW12");

	const rainbow = createAdventure(null, "hard", [], "rainbow");
	let replacedWords = rainbow.assignments.some(
		(assignment) => assignment.questionId === "HW12",
	);
	const rainbowHw12 = {
		...rainbow,
		assignments: rainbow.assignments.map((assignment) => {
			const question = bank.get(assignment.questionId);
			if (replacedWords || question?.subject !== "words") return assignment;
			replacedWords = true;
			return {
				...assignment,
				questionId: "HW12",
				optionOrder: [...(bank.get("HW12")?.options ?? [])],
			};
		}),
	};
	const restoredRainbow = restore(
		JSON.stringify({
			schemaVersion: 2,
			characterId: "nila",
			adventure: rainbowHw12,
		}),
	);
	expect(restoredRainbow.adventure?.world).toBe("rainbow");
	expect(
		restoredRainbow.adventure?.assignments.some(
			(assignment) => assignment.questionId === "HW12",
		),
	).toBe(true);
});

test("easy colour word choices are recognised swatch labels", () => {
	for (const id of [
		"K2-E-C17",
		"K2-E-C18",
		"K2-E-C19",
		"K2-E-C20",
		"K2-E-C21",
		"K2-E-C22",
		"K2-E-C23",
		"K2-E-C24",
		"K2-E-C25",
	]) {
		const question = bank.get(id);
		expect(question?.options.every((option) => isColourName(option))).toBe(
			true,
		);
	}
});

test("empty garden with no seeds asks the player to earn one", () => {
	expect(gardenInstruction(emptyGarden(), null)).toBe(
		"You have no seeds yet. Play to earn one!",
	);
	expect(questions.length).toBeGreaterThanOrEqual(612);
});
