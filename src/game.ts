import {
	bank,
	categories,
	isWorldId,
	type Mode,
	modes,
	type Subject,
	subjects,
	type WorldId,
} from "./questions";

export const storageKey = "nila-star-collector:v1";
export const characters = ["nila", "violet", "rio"] as const;
export type Character = (typeof characters)[number];
export const stars = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
export const rainbowQuestionsPerSubject = stars.length / subjects.length;
export const questionLimitMs = 10000;
type Assignment = { starId: number; questionId: string; optionOrder: string[] };
export type Adventure = {
	mode: Mode;
	world: WorldId;
	legacyMixed?: boolean;
	assignments: Assignment[];
	collectedStarIds: number[];
	resolvedStarIds: number[];
	activeStarId: number | null;
	roundId?: string;
	startedAt?: number;
	finishedAt?: number;
	timerLeftMs?: number;
	questionOpenedAt?: number;
};

export type ShownHistory = Record<Subject, string[]>;
export type Save = {
	schemaVersion: 2;
	characterId: Character;
	adventure: Adventure | null;
};
export const fresh: Save = {
	schemaVersion: 2,
	characterId: "nila",
	adventure: null,
};

function shuffle<T>(items: T[]): T[] {
	const result = [...items];
	for (let i = result.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[result[i], result[j]] = [result[j], result[i]];
	}
	return result;
}

export function newRoundId(): string {
	return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function legacyRoundId(
	profileId: string,
	adventure: Pick<Adventure, "startedAt" | "assignments">,
): string {
	const started = adventure.startedAt ?? "open";
	const questions = adventure.assignments
		.map((assignment) => assignment.questionId)
		.join(",");
	return `legacy:${profileId}:${started}:${questions}`;
}

export function ensureRoundId(
	adventure: Adventure,
	fallback: string,
): Adventure {
	if (adventure.roundId) return adventure;
	return { ...adventure, roundId: fallback };
}

function sequential(ids: number[]): boolean {
	return ids.every((id, i) => id === i + 1 && id <= stars.length);
}

export function emptyShownHistory(): ShownHistory {
	return { maths: [], shapes: [], logic: [], colours: [], words: [] };
}

export function historyFromIds(ids: readonly string[]): ShownHistory {
	const shown = emptyShownHistory();
	for (const id of ids) {
		const question = bank.get(id);
		if (!question) continue;
		if (!shown[question.subject].includes(id)) shown[question.subject].push(id);
	}
	return shown;
}

function shownSet(history: ShownHistory, subject: Subject): Set<string> {
	return new Set(history[subject] ?? []);
}

function pickFromSubject(
	mode: Mode,
	subject: Subject,
	history: ShownHistory,
	used: Set<string>,
	avoid: Set<string>,
) {
	const pool = [...bank.values()].filter(
		(question) => question.mode === mode && question.subject === subject,
	);
	if (pool.length < 1) throw new Error("Not enough questions");
	const shown = shownSet(history, subject);
	const unused = pool.filter(
		(question) => !shown.has(question.id) && !used.has(question.id),
	);
	const cycling = unused.length === 0;
	const prefer = shuffle(
		cycling ? pool.filter((q) => !used.has(q.id)) : unused,
	);
	const fallback = shuffle(pool.filter((q) => !used.has(q.id)));
	return (
		prefer.find((question) => !avoid.has(question.id)) ??
		prefer[0] ??
		fallback.find((question) => !avoid.has(question.id)) ??
		fallback[0]
	);
}

export function unusedQuestionIds(
	mode: Mode,
	shownIds: readonly string[] = [],
	world: WorldId = "rainbow",
): string[] {
	const history = historyFromIds(shownIds);
	const pool =
		world === "rainbow"
			? [...bank.values()].filter((question) => question.mode === mode)
			: [...bank.values()].filter(
					(question) => question.mode === mode && question.subject === world,
				);
	return pool
		.filter((question) => !shownSet(history, question.subject).has(question.id))
		.map((question) => question.id);
}

export function nextShownHistory(
	mode: Mode,
	history: ShownHistory,
	assignedIds: readonly string[],
): ShownHistory {
	const next = emptyShownHistory();
	for (const subject of subjects) {
		const bankIds = [...bank.values()]
			.filter(
				(question) => question.mode === mode && question.subject === subject,
			)
			.map((question) => question.id);
		const known = new Set(bankIds);
		const previous = (history[subject] ?? []).filter((id) => known.has(id));
		const assigned = assignedIds.filter((id) => {
			const question = bank.get(id);
			return question?.mode === mode && question.subject === subject;
		});
		const unused = bankIds.filter((id) => !previous.includes(id));
		const cycle = unused.length === 0 ? [] : previous;
		next[subject] = [...new Set([...cycle, ...assigned])];
	}
	return next;
}

export function nextShownIds(
	mode: Mode,
	shownIds: readonly string[],
	assignedIds: readonly string[],
): string[] {
	const next = nextShownHistory(mode, historyFromIds(shownIds), assignedIds);
	return subjects.flatMap((subject) => next[subject]);
}

function asShownHistory(shown: readonly string[] | ShownHistory): ShownHistory {
	if ("maths" in shown) return shown;
	return historyFromIds(shown);
}

export function createAdventure(
	previous: Adventure | null,
	mode: Mode = previous?.mode ?? "easy",
	shown: readonly string[] | ShownHistory = [],
	world: WorldId = previous?.world ?? "rainbow",
): Adventure {
	const history = asShownHistory(shown);
	const avoid = new Set(previous?.assignments.map((a) => a.questionId) ?? []);
	const used = new Set<string>();
	const picks =
		world === "rainbow"
			? subjects.flatMap((subject) =>
					Array.from({ length: rainbowQuestionsPerSubject }, () => {
						const question = pickFromSubject(
							mode,
							subject,
							history,
							used,
							avoid,
						);
						if (!question) throw new Error("Not enough questions");
						used.add(question.id);
						return question;
					}),
				)
			: Array.from({ length: stars.length }, () => {
					const question = pickFromSubject(mode, world, history, used, avoid);
					if (!question) throw new Error("Not enough questions");
					used.add(question.id);
					return question;
				});
	return {
		mode,
		world,
		roundId: newRoundId(),
		assignments: shuffle(picks).map((q, i) => ({
			starId: i + 1,
			questionId: q.id,
			optionOrder: shuffle(q.options),
		})),
		collectedStarIds: [],
		resolvedStarIds: [],
		activeStarId: null,
	};
}

function readTime(value: unknown): number | undefined {
	return typeof value === "number" && Number.isFinite(value) && value >= 0
		? value
		: undefined;
}

function timedAdventure(adventure: Adventure): boolean {
	return adventure.mode !== "easy" && adventure.activeStarId !== null;
}

export function remainingQuestionMs(
	adventure: Adventure,
	now = Date.now(),
): number {
	const left = adventure.timerLeftMs ?? questionLimitMs;
	if (adventure.questionOpenedAt === undefined) return Math.max(0, left);
	return Math.max(0, left - Math.max(0, now - adventure.questionOpenedAt));
}

export function pauseQuestionTimer(
	adventure: Adventure,
	now = Date.now(),
): Adventure {
	if (!timedAdventure(adventure) || adventure.questionOpenedAt === undefined)
		return adventure;
	return {
		...adventure,
		timerLeftMs: remainingQuestionMs(adventure, now),
		questionOpenedAt: undefined,
	};
}

export function startQuestionTimer(
	adventure: Adventure,
	now = Date.now(),
): Adventure {
	if (!timedAdventure(adventure))
		return { ...adventure, questionOpenedAt: undefined };
	if (adventure.questionOpenedAt !== undefined) return adventure;
	return {
		...adventure,
		timerLeftMs: adventure.timerLeftMs ?? questionLimitMs,
		questionOpenedAt: now,
	};
}

export function retuneAdventure(
	current: Adventure,
	mode: Mode,
	shown: readonly string[] | ShownHistory = [],
	world: WorldId = current.world,
): Adventure {
	if (current.mode === mode && current.world === world) return current;
	return createAdventure(current, mode, shown, world);
}

function readAdventure(
	adventure: unknown,
	fallbackMode: Mode,
): Adventure | null {
	if (adventure === null) return null;
	if (!adventure || typeof adventure !== "object") return null;
	const data = adventure as Partial<Adventure> & {
		collectedStarIds?: number[];
		roundId?: unknown;
		startedAt?: unknown;
		finishedAt?: unknown;
		timerLeftMs?: unknown;
		questionOpenedAt?: unknown;
	};
	const mode = modes.includes(data.mode as Mode)
		? (data.mode as Mode)
		: fallbackMode;
	const storedWorld = isWorldId((data as { world?: unknown }).world)
		? ((data as { world: WorldId }).world as WorldId)
		: undefined;
	const legacyMixed =
		Boolean((data as { legacyMixed?: unknown }).legacyMixed) || !storedWorld;
	const world = storedWorld ?? "rainbow";
	const assignments = data.assignments;
	const collectedStarIds = data.collectedStarIds;
	const resolvedStarIds = Array.isArray(data.resolvedStarIds)
		? data.resolvedStarIds
		: collectedStarIds;
	const activeStarId = data.activeStarId ?? null;
	if (
		!Array.isArray(assignments) ||
		assignments.length !== stars.length ||
		!Array.isArray(collectedStarIds) ||
		!Array.isArray(resolvedStarIds) ||
		!sequential(resolvedStarIds) ||
		collectedStarIds.some(
			(id, i) =>
				!resolvedStarIds.includes(id) ||
				id < 1 ||
				id > stars.length ||
				(i > 0 && id <= collectedStarIds[i - 1]),
		) ||
		(activeStarId !== null &&
			(resolvedStarIds.length === stars.length ||
				activeStarId !== stars[resolvedStarIds.length]))
	)
		return null;
	const seen = new Set<string>();
	const coveredCategories = new Set<string>();
	for (const [i, a] of assignments.entries()) {
		const q = bank.get(a.questionId);
		if (
			a.starId !== i + 1 ||
			!q ||
			q.mode !== mode ||
			seen.has(q.id) ||
			!Array.isArray(a.optionOrder) ||
			a.optionOrder.length !== 3 ||
			!q.options.every((o) => a.optionOrder.includes(o))
		)
			return null;
		if (
			!legacyMixed &&
			world !== "rainbow" &&
			q.subject !== world &&
			!(q.id === "HW12" && world === "logic")
		)
			return null;
		seen.add(q.id);
		coveredCategories.add(q.category);
	}
	if (legacyMixed && coveredCategories.size !== categories.length) return null;
	if (!legacyMixed && world === "rainbow") {
		const subjectCounts = Object.fromEntries(
			subjects.map((subject) => [subject, 0]),
		) as Record<Subject, number>;
		for (const assignment of assignments) {
			const question = bank.get(assignment.questionId);
			if (question) subjectCounts[question.subject] += 1;
		}
		if (
			subjects.some(
				(subject) => subjectCounts[subject] !== rainbowQuestionsPerSubject,
			)
		)
			return null;
	}
	return {
		mode,
		world,
		legacyMixed: legacyMixed || undefined,
		assignments: assignments.map(({ starId, questionId, optionOrder }) => ({
			starId,
			questionId,
			optionOrder,
		})),
		activeStarId,
		collectedStarIds,
		resolvedStarIds,
		roundId:
			typeof data.roundId === "string" && data.roundId.trim()
				? data.roundId.trim()
				: undefined,
		startedAt: readTime(data.startedAt),
		finishedAt: readTime(data.finishedAt),
		timerLeftMs: readTime(data.timerLeftMs),
		questionOpenedAt: readTime(data.questionOpenedAt),
	};
}

export function restore(raw: string | null): Save {
	if (!raw) return fresh;
	try {
		const data = JSON.parse(raw);
		if (!characters.includes(data?.characterId)) return fresh;
		const { characterId } = data;
		if (data.schemaVersion === 1) {
			if (data.adventure === null) return { ...fresh, characterId };
			const adventure = readAdventure(data.adventure, "easy");
			return adventure ? { ...fresh, characterId, adventure } : fresh;
		}
		if (data.schemaVersion !== 2) return fresh;
		if (data.adventure === null) return { ...fresh, characterId };
		const adventure = readAdventure(data.adventure, "easy");
		return adventure ? { ...fresh, characterId, adventure } : fresh;
	} catch {
		return fresh;
	}
}

export type Screen =
	"welcome" | "chooser" | "garden" | "challenge" | "complete" | "flowers";
export type State = {
	save: Save;
	screen: Screen;
	wrong?: string;
	rewarded?: number;
	missed?: number;
};
type Event =
	| { type: "select"; character: Character }
	| { type: "load"; save: Save }
	| { type: "start"; adventure: Adventure }
	| { type: "retune"; adventure: Adventure }
	| { type: "finish"; finishedAt: number }
	| { type: "home" | "resume" | "flowers" | "back" | "continue" | "choose" }
	| { type: "open"; star: number }
	| { type: "answer"; star: number; option: string }
	| { type: "timeout"; star: number };

function closeStar(state: State, star: number, collected: boolean): State {
	const a = state.save.adventure;
	if (!a) return state;
	const resolvedStarIds = [...a.resolvedStarIds, star];
	return {
		screen: state.screen,
		rewarded: collected ? star : undefined,
		missed: collected ? undefined : star,
		wrong: collected ? undefined : state.wrong,
		save: {
			...state.save,
			adventure: {
				...a,
				collectedStarIds: collected
					? [...a.collectedStarIds, star]
					: a.collectedStarIds,
				resolvedStarIds,
				activeStarId: null,
				timerLeftMs: undefined,
				questionOpenedAt: undefined,
				finishedAt:
					resolvedStarIds.length === stars.length
						? (a.finishedAt ?? Date.now())
						: a.finishedAt,
			},
		},
	};
}

export function reduce(state: State, action: Event): State {
	const { save, screen } = state;
	const a = save.adventure;
	const resolved = a?.resolvedStarIds.length ?? 0;
	const map = resolved === stars.length ? "complete" : "garden";
	switch (action.type) {
		case "select":
			return { ...state, save: { ...save, characterId: action.character } };
		case "load":
			return { screen: "welcome", save: action.save };
		case "finish":
			if (
				!a ||
				a.resolvedStarIds.length !== stars.length ||
				a.finishedAt !== undefined
			)
				return state;
			return {
				...state,
				save: {
					...save,
					adventure: { ...a, finishedAt: action.finishedAt },
				},
			};
		case "start":
			return {
				screen: "garden",
				save: { ...save, adventure: action.adventure },
			};
		case "retune":
			if (!a || resolved === stars.length) return state;
			return {
				...state,
				wrong: undefined,
				save: { ...save, adventure: action.adventure },
			};
		case "choose":
			return {
				screen: "chooser",
				save: a ? { ...save, adventure: pauseQuestionTimer(a) } : save,
			};
		case "home":
			return {
				screen: "welcome",
				save: a ? { ...save, adventure: pauseQuestionTimer(a) } : save,
			};
		case "back":
			return {
				screen:
					screen === "challenge"
						? map
						: screen === "flowers"
							? a
								? map
								: "welcome"
							: "welcome",
				save:
					a && screen === "challenge"
						? { ...save, adventure: pauseQuestionTimer(a) }
						: save,
			};
		case "resume":
			if (!a) return state;
			return {
				screen: a.activeStarId ? "challenge" : map,
				save: {
					...save,
					adventure: a.activeStarId ? startQuestionTimer(a) : a,
				},
			};
		case "flowers":
			return { screen: "flowers", save };
		case "open":
			if (!a || screen !== "garden" || action.star !== stars[resolved])
				return state;
			return {
				screen: "challenge",
				save: {
					...save,
					adventure: startQuestionTimer({
						...a,
						activeStarId: action.star,
						startedAt: a.startedAt ?? Date.now(),
						timerLeftMs:
							a.activeStarId === action.star
								? a.timerLeftMs
								: a.mode === "easy"
									? undefined
									: questionLimitMs,
						questionOpenedAt:
							a.activeStarId === action.star ? a.questionOpenedAt : undefined,
					}),
				},
			};
		case "answer": {
			if (
				!a ||
				screen !== "challenge" ||
				action.star !== a.activeStarId ||
				action.star !== stars[resolved] ||
				a.resolvedStarIds.includes(action.star) ||
				state.rewarded ||
				state.missed
			)
				return state;
			const assignment = a.assignments[resolved];
			if (!assignment.optionOrder.includes(action.option)) return state;
			const correct =
				bank.get(assignment.questionId)?.correct === action.option;
			if (correct) return closeStar(state, action.star, true);
			if (a.mode === "easy") return { ...state, wrong: action.option };
			return closeStar({ ...state, wrong: action.option }, action.star, false);
		}
		case "timeout": {
			if (
				!a ||
				a.mode === "easy" ||
				screen !== "challenge" ||
				action.star !== a.activeStarId ||
				action.star !== stars[resolved] ||
				state.rewarded ||
				state.missed
			)
				return state;
			return closeStar({ ...state, wrong: "timeout" }, action.star, false);
		}
		case "continue":
			return state.rewarded || state.missed ? { screen: map, save } : state;
	}
}
