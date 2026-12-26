import { expect, test } from "vitest";
import {
	type Adventure,
	createAdventure,
	fresh,
	nextShownIds,
	questionLimitMs,
	reduce,
	remainingQuestionMs,
	restore,
	retuneAdventure,
	type State,
	stars,
} from "../src/game";
import {
	bank,
	categories,
	modes,
	questions,
	questionsFor,
	subjectPool,
	subjects,
	validateBank,
} from "../src/questions";

function launch(mode: "easy" | "medium" | "hard" = "easy"): State {
	return reduce(
		{ screen: "welcome", save: { ...fresh, characterId: "violet" } },
		{ type: "start", adventure: createAdventure(null, mode) },
	);
}

test("every question has a unique ID, a hint and exactly one correct choice", () => {
	expect(bank.size).toBe(questions.length);
	expect(questions.filter((q) => !q.id.startsWith("HW")).length).toBe(600);
	expect(validateBank()).toEqual([]);
	for (const mode of modes) {
		const pool = questionsFor(mode);
		expect(pool.length).toBeGreaterThanOrEqual(200);
		expect(new Set(pool.map((q) => q.id)).size).toBe(pool.length);
		for (const category of categories)
			expect(
				pool.filter((q) => q.category === category).length,
			).toBeGreaterThanOrEqual(50);
		expect(new Set(pool.map((q) => q.category))).toEqual(new Set(categories));
		for (const subject of subjects)
			expect(subjectPool(mode, subject).length).toBeGreaterThanOrEqual(15);
	}
	for (const q of questions) {
		expect(new Set(q.options).size).toBe(3);
		expect(q.options).toContain(q.correct);
		expect(q.hint).toBeTruthy();
		if (q.category === "counting" && q.items)
			expect(q.items.filter((i) => i !== "+").length).toBeGreaterThan(0);
		for (const label of [...q.options, ...(q.items ?? [])])
			expect(label.length).toBeGreaterThan(0);
	}
});

test("two draws from a mode bank of 200 can pick different questions", () => {
	for (const mode of modes) {
		const first = createAdventure(null, mode)
			.assignments.map((a) => a.questionId)
			.join();
		let differed = false;
		for (let i = 0; i < 40; i++) {
			const next = createAdventure(null, mode)
				.assignments.map((a) => a.questionId)
				.join();
			if (next !== first) {
				differed = true;
				break;
			}
		}
		expect(differed).toBe(true);
	}
});

test("shown questions are not redrawn until a subject pool is exhausted", () => {
	for (const mode of modes) {
		let shown: string[] = [];
		let last: Adventure | null = null;
		const seen = new Set<string>();
		const draws = Math.min(
			...subjects.map((subject) =>
				Math.floor(subjectPool(mode, subject).length / 2),
			),
		);
		for (let i = 0; i < draws; i++) {
			const next = createAdventure(last, mode, shown, "rainbow");
			const ids = next.assignments.map((a) => a.questionId);
			expect(ids.every((id) => !shown.includes(id))).toBe(true);
			for (const id of ids) {
				expect(seen.has(id)).toBe(false);
				seen.add(id);
			}
			shown = nextShownIds(mode, shown, ids);
			last = next;
		}
		const replay = createAdventure(last, mode, shown, "rainbow");
		expect(
			replay.assignments.every((a) =>
				questionsFor(mode).some((q) => q.id === a.questionId),
			),
		).toBe(true);
	}
});

test("each draw covers all categories and at least one new question", () => {
	for (const mode of modes) {
		let last: Adventure | null = null;
		for (let i = 0; i < 80; i++) {
			const next: Adventure = createAdventure(last, mode);
			const ids = next.assignments.map((a) => a.questionId);
			expect(next.mode).toBe(mode);
			expect(new Set(ids).size).toBe(stars.length);
			expect(new Set(ids.map((id) => bank.get(id)?.subject))).toEqual(
				new Set(subjects),
			);
			for (const subject of subjects)
				expect(
					ids.filter((id) => bank.get(id)?.subject === subject),
				).toHaveLength(2);
			expect(ids.every((id) => bank.get(id)?.mode === mode)).toBe(true);
			expect(
				ids.some((id) => !last?.assignments.some((a) => a.questionId === id)),
			).toBe(true);
			for (const a of next.assignments)
				expect(new Set(a.optionOrder)).toEqual(
					new Set(bank.get(a.questionId)?.options),
				);
			last = next;
		}
	}
});

test("completion time starts when the first question opens", () => {
	const garden = launch();
	expect(garden.save.adventure?.startedAt).toBeUndefined();
	const first = reduce(garden, { type: "open", star: 1 });
	const startedAt = first.save.adventure?.startedAt;
	expect(startedAt).toEqual(expect.any(Number));
	const answered = reduce(first, {
		type: "answer",
		star: 1,
		option: bank.get(first.save.adventure?.assignments[0].questionId as string)
			?.correct as string,
	});
	const next = reduce(reduce(answered, { type: "continue" }), {
		type: "open",
		star: 2,
	});
	expect(next.save.adventure?.startedAt).toBe(startedAt);
	expect(restore(JSON.stringify(next.save)).adventure?.startedAt).toBe(
		startedAt,
	);
});

test("timed questions last ten seconds", () => {
	expect(questionLimitMs).toBe(10000);
});

test("leaving a timed question keeps the remaining time", () => {
	let state = launch("medium");
	state = reduce(state, { type: "open", star: 1 });
	const openedAt = state.save.adventure?.questionOpenedAt;
	expect(openedAt).toEqual(expect.any(Number));
	expect(state.save.adventure?.timerLeftMs).toBe(questionLimitMs);
	expect(
		remainingQuestionMs(
			state.save.adventure as Adventure,
			(openedAt as number) + 1800,
		),
	).toBe(questionLimitMs - 1800);
	const home = reduce(state, { type: "home" });
	expect(home.save.adventure?.questionOpenedAt).toBeUndefined();
	expect(home.save.adventure?.timerLeftMs).toBeLessThanOrEqual(questionLimitMs);
	expect(home.save.adventure?.activeStarId).toBe(1);
	const resumed = reduce(home, { type: "resume" });
	expect(resumed.screen).toBe("challenge");
	expect(resumed.save.adventure?.questionOpenedAt).toEqual(expect.any(Number));
	expect(resumed.save.adventure?.timerLeftMs).toBe(
		home.save.adventure?.timerLeftMs,
	);
	expect(restore(JSON.stringify(home.save)).adventure?.timerLeftMs).toBe(
		home.save.adventure?.timerLeftMs,
	);
});

test("changing difficulty starts a fresh round", () => {
	let state = launch("easy");
	state = reduce(state, { type: "open", star: 1 });
	state = reduce(state, {
		type: "answer",
		star: 1,
		option: bank.get(state.save.adventure?.assignments[0].questionId as string)
			?.correct as string,
	});
	state = reduce(state, { type: "continue" });
	const current = state.save.adventure;
	if (!current) throw new Error("No adventure");
	const next = retuneAdventure(current, "hard");
	expect(next.mode).toBe("hard");
	expect(next.collectedStarIds).toEqual([]);
	expect(next.resolvedStarIds).toEqual([]);
	expect(next.activeStarId).toBeNull();
	expect(next.startedAt).toBeUndefined();
	expect(
		next.assignments.every((a) => bank.get(a.questionId)?.mode === "hard"),
	).toBe(true);
	const resumed = reduce(
		{ screen: "welcome", save: { ...state.save, adventure: next } },
		{ type: "resume" },
	);
	expect(resumed.save.adventure?.mode).toBe("hard");
	expect(resumed.screen).toBe("garden");
});

test("completion time stops when the last star is resolved", () => {
	let state = launch();
	const adventure = state.save.adventure;
	if (!adventure) throw new Error("No adventure");
	for (const { starId: star, questionId } of adventure.assignments) {
		state = reduce(state, { type: "open", star });
		state = reduce(state, {
			type: "answer",
			star,
			option: bank.get(questionId)?.correct as string,
		});
		if (star < stars.length) state = reduce(state, { type: "continue" });
	}
	const finishedAt = state.save.adventure?.finishedAt;
	expect(finishedAt).toEqual(expect.any(Number));
	expect(state.save.adventure?.startedAt).toEqual(expect.any(Number));
	expect(finishedAt as number).toBeGreaterThanOrEqual(
		state.save.adventure?.startedAt as number,
	);
	const later = reduce(state, { type: "continue" });
	expect(later.screen).toBe("complete");
	expect(later.save.adventure?.finishedAt).toBe(finishedAt);
	expect(
		reduce(later, {
			type: "finish",
			finishedAt: (finishedAt as number) + 5000,
		}),
	).toBe(later);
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
	expect(reduce(back, { type: "choose" }).screen).toBe("chooser");
});

test("medium and hard allow one attempt and continue without a star", () => {
	for (const mode of ["medium", "hard"] as const) {
		let state = launch(mode);
		state = reduce(state, { type: "open", star: 1 });
		const a = state.save.adventure?.assignments[0];
		if (!a) throw new Error("No question");
		const wrong = a.optionOrder.find(
			(o) => o !== bank.get(a.questionId)?.correct,
		) as string;
		const missed = reduce(state, { type: "answer", option: wrong, star: 1 });
		expect(missed.missed).toBe(1);
		expect(missed.save.adventure?.collectedStarIds).toEqual([]);
		expect(missed.save.adventure?.resolvedStarIds).toEqual([1]);
		expect(
			reduce(missed, { type: "answer", option: a.optionOrder[0], star: 1 }),
		).toBe(missed);
		const next = reduce(missed, { type: "continue" });
		expect(next.screen).toBe("garden");
		const timed = reduce(next, { type: "open", star: 2 });
		const expired = reduce(timed, { type: "timeout", star: 2 });
		expect(expired.missed).toBe(2);
		expect(expired.save.adventure?.collectedStarIds).toEqual([]);
		expect(expired.save.adventure?.resolvedStarIds).toEqual([1, 2]);
	}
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
		expect(state.screen).toBe(star === stars.length ? "complete" : "garden");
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
		.filter((q) => q.mode === "easy" && q.category !== "shape")
		.slice(0, stars.length)
		.map((q, i) => ({
			questionId: q.id,
			optionOrder: q.options,
			starId: i + 1,
		}));
	const mathsOnly = questions
		.filter((q) => q.mode === "easy" && q.subject === "maths")
		.slice(0, stars.length)
		.map((q, i) => ({
			questionId: q.id,
			optionOrder: q.options,
			starId: i + 1,
		}));
	for (const patch of [
		{ assignments: noShapes, world: undefined, legacyMixed: true },
		{ assignments: mathsOnly, world: "rainbow" },
		{ assignments: a.assignments.slice(0, 5) },
		{ collectedStarIds: [1, 1] },
		{ collectedStarIds: [2], resolvedStarIds: [2] },
		{ activeStarId: 2 },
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
		JSON.stringify({ ...save, schemaVersion: 3 }),
		JSON.stringify({ ...save, characterId: "unknown" }),
	])
		expect(restore(raw)).toEqual(fresh);
});
