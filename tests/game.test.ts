import { expect, test } from "vitest";
import {
	type Adventure,
	createAdventure,
	fresh,
	reduce,
	restore,
	type State,
	stars,
} from "../src/game";
import { bank, categories, questions } from "../src/questions";

function launch(): State {
	return reduce(
		{ screen: "welcome", save: { ...fresh, characterId: "violet" } },
		{ type: "start", adventure: createAdventure(null) },
	);
}

test("every question has a unique ID, a hint and exactly one correct choice", () => {
	expect(bank.size).toBe(questions.length);
	expect(bank.size).toBeGreaterThanOrEqual(15);
	for (const q of questions) {
		expect(new Set(q.options).size).toBe(3);
		expect(q.options).toContain(q.correct);
		expect(q.hint).toBeTruthy();
		if (q.category === "counting")
			expect(q.items?.filter((i) => i !== "+").length).toBe(Number(q.correct));
	}
});

test("each draw covers all categories and at least one new question", () => {
	let last: Adventure | null = null;
	for (let i = 0; i < 250; i++) {
		const next: Adventure = createAdventure(last);
		const ids = next.assignments.map((a) => a.questionId);
		expect(new Set(ids).size).toBe(5);
		expect(new Set(ids.map((id) => bank.get(id)?.category))).toEqual(
			new Set(categories),
		);
		expect(
			ids.some((id) => !last?.assignments.some((a) => a.questionId === id)),
		).toBe(true);
		for (const a of next.assignments)
			expect(new Set(a.optionOrder)).toEqual(
				new Set(bank.get(a.questionId)?.options),
			);
		last = next;
	}
});

test("locked stars, retries, Home and Back preserve identity, choices and score", () => {
	const garden = launch();
	expect(reduce(garden, { type: "open", star: 2 })).toBe(garden);
	const challenge = reduce(garden, { type: "open", star: 1 });
	const a = challenge.save.adventure?.assignments[0];
	if (!a) throw new Error("No question");
	const wrong = a.optionOrder.find(
		(o) => o !== bank.get(a.questionId)?.correct,
	) as string;
	for (let i = 0; i < 10; i++) {
		const attempt = reduce(challenge, {
			type: "answer",
			option: wrong,
			star: 1,
		});
		expect(attempt.wrong).toBe(wrong);
		expect(attempt.save).toBe(challenge.save);
		expect(attempt.screen).toBe("challenge");
	}
	const back = reduce(challenge, { type: "back" });
	expect(back.screen).toBe("garden");
	const home = reduce(back, { type: "home" });
	const saved = restore(JSON.stringify(home.save));
	expect(reduce({ ...home, save: saved }, { type: "resume" })).toEqual(
		challenge,
	);
	expect(
		reduce(back, { type: "start", adventure: createAdventure(null) }),
	).toBe(back);
});

test("rewards are atomic, persist before Continue and cannot be collected twice", () => {
	let state = launch();
	const adventure = state.save.adventure;
	if (!adventure) throw new Error("No adventure");
	for (const { starId: star, questionId } of adventure.assignments) {
		state = reduce(state, { type: "open", star });
		const option = bank.get(questionId)?.correct as string;
		const action = { type: "answer", star, option } as const;
		const won = reduce(state, action);
		expect(won.save.adventure?.collectedStarIds).toEqual(stars.slice(0, star));
		expect(reduce(won, action)).toBe(won);
		state = reduce(won, { type: "continue" });
		expect(state.screen).toBe(star === 5 ? "complete" : "garden");
		expect(reduce(state, { type: "open", star })).toBe(state);
		const reload: State = {
			screen: "welcome",
			save: restore(JSON.stringify(won.save)),
		};
		expect(reduce(reload, { type: "resume" })).toEqual(state);
		expect(
			reduce(reduce(state, { type: "flowers" }), { type: "back" }),
		).toEqual(state);
	}
	const replay = reduce(state, {
		type: "start",
		adventure: createAdventure(adventure),
	});
	expect(replay.save.characterId).toBe("violet");
	expect(replay.save.adventure?.collectedStarIds).toEqual([]);
	expect(replay.screen).toBe("garden");
});

test("invalid saves recover safely, even when nested fields are malformed", () => {
	const a = createAdventure(null);
	const save = { ...fresh, characterId: "violet", adventure: a };
	const noShapes = questions
		.filter((q) => q.category !== "shape")
		.slice(0, 5)
		.map((q, i) => ({
			questionId: q.id,
			optionOrder: q.options,
			starId: i + 1,
		}));
	for (const patch of [
		{ assignments: noShapes },
		{ collectedStarIds: [1, 1] },
		{ collectedStarIds: [2] },
		{ activeStarId: 2 },
		{ activeStarId: undefined, collectedStarIds: stars },
		{ assignments: [null, ...a.assignments.slice(1)] },
		{
			assignments: a.assignments.map((q) => ({
				...q,
				optionOrder: ["A", "A", "B"],
			})),
		},
		{
			assignments: a.assignments.map((q) => ({ ...q, questionId: "unknown" })),
		},
		{
			assignments: a.assignments.map((q) => ({
				...a.assignments[0],
				starId: q.starId,
			})),
		},
	])
		expect(
			restore(JSON.stringify({ ...save, adventure: { ...a, ...patch } })),
		).toEqual(fresh);
	for (const raw of [
		null,
		"{",
		"null",
		JSON.stringify({ ...save, schemaVersion: 2 }),
		JSON.stringify({ ...save, characterId: "unknown" }),
	])
		expect(restore(raw)).toEqual(fresh);
});
