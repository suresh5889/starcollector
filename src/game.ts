import { bank, categories, questions } from "./questions";

export const storageKey = "nila-star-collector:v1";
export const characters = ["nila", "violet"] as const;
export type Character = (typeof characters)[number];
export const stars = [1, 2, 3, 4, 5] as const;
type Assignment = { starId: number; questionId: string; optionOrder: string[] };
export type Adventure = {
	assignments: Assignment[];
	collectedStarIds: number[];
	activeStarId: number | null;
};
type Save = {
	schemaVersion: 1;
	characterId: Character;
	adventure: Adventure | null;
};
export const fresh: Save = {
	schemaVersion: 1,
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

export function createAdventure(previous: Adventure | null): Adventure {
	const pool = shuffle(questions);
	const picks = categories.map(
		(category) =>
			pool.find((q) => q.category === category) as (typeof pool)[number],
	);
	// At least one new question even if the random source repeats exactly.
	const extra = pool.find(
		(q) =>
			!picks.includes(q) &&
			!previous?.assignments.some((a) => a.questionId === q.id),
	);
	if (!extra) throw new Error("Not enough questions");
	return {
		assignments: shuffle([...picks, extra]).map((q, i) => ({
			starId: i + 1,
			questionId: q.id,
			optionOrder: shuffle(q.options),
		})),
		collectedStarIds: [],
		activeStarId: null,
	};
}

export function restore(raw: string | null): Save {
	if (!raw) return fresh;
	try {
		const data = JSON.parse(raw);
		if (data?.schemaVersion !== 1 || !characters.includes(data.characterId))
			return fresh;
		const { characterId, adventure } = data;
		if (adventure === null) return { ...fresh, characterId };
		const { assignments, collectedStarIds, activeStarId } =
			adventure as Adventure;
		if (
			!Array.isArray(assignments) ||
			assignments.length !== stars.length ||
			!Array.isArray(collectedStarIds) ||
			collectedStarIds.some((s, i) => s !== i + 1 || s > stars.length) ||
			(activeStarId !== null &&
				(collectedStarIds.length === stars.length ||
					activeStarId !== stars[collectedStarIds.length]))
		)
			return fresh;
		const seen = new Set<string>();
		const covered = new Set<string>();
		for (const [i, a] of assignments.entries()) {
			const q = bank.get(a.questionId);
			if (
				a.starId !== i + 1 ||
				!q ||
				seen.has(q.id) ||
				!Array.isArray(a.optionOrder) ||
				a.optionOrder.length !== 3 ||
				!q.options.every((o) => a.optionOrder.includes(o))
			)
				return fresh;
			seen.add(q.id);
			covered.add(q.category);
		}
		if (covered.size !== categories.length) return fresh;
		return {
			...fresh,
			characterId,
			adventure: {
				assignments: assignments.map(({ starId, questionId, optionOrder }) => ({
					starId,
					questionId,
					optionOrder,
				})),
				activeStarId,
				collectedStarIds,
			},
		};
	} catch {
		return fresh;
	}
}

export type Screen =
	"welcome" | "garden" | "challenge" | "complete" | "flowers";
export type State = {
	save: Save;
	screen: Screen;
	wrong?: string;
	rewarded?: number;
};
type Event =
	| { type: "select"; character: Character }
	| { type: "start"; adventure: Adventure }
	| { type: "home" | "resume" | "flowers" | "back" | "continue" }
	| { type: "open"; star: number }
	| { type: "answer"; star: number; option: string };

export function reduce(state: State, action: Event): State {
	const { save, screen } = state;
	const a = save.adventure;
	const count = a?.collectedStarIds.length ?? 0;
	const map = count === stars.length ? "complete" : "garden";
	switch (action.type) {
		case "select":
			return { ...state, save: { ...save, characterId: action.character } };
		case "start":
			if (a && count !== stars.length) return state;
			return {
				screen: "garden",
				save: { ...save, adventure: action.adventure },
			};
		case "home":
			return { screen: "welcome", save };
		case "back":
			return {
				screen:
					screen === "challenge" || screen === "flowers" ? map : "welcome",
				save,
			};
		case "resume":
			return a ? { screen: a.activeStarId ? "challenge" : map, save } : state;
		case "flowers":
			return a ? { screen: "flowers", save } : state;
		case "open":
			if (!a || screen !== "garden" || action.star !== stars[count])
				return state;
			return {
				screen: "challenge",
				save: { ...save, adventure: { ...a, activeStarId: action.star } },
			};
		case "answer": {
			if (
				!a ||
				screen !== "challenge" ||
				action.star !== a.activeStarId ||
				action.star !== stars[count] ||
				a.collectedStarIds.includes(action.star)
			)
				return state;
			const assignment = a.assignments[count];
			if (!assignment.optionOrder.includes(action.option)) return state;
			if (bank.get(assignment.questionId)?.correct !== action.option)
				return { ...state, wrong: action.option };
			// Award and close atomically. Feedback is transient, not part of the save.
			return {
				screen,
				rewarded: action.star,
				save: {
					...save,
					adventure: {
						...a,
						collectedStarIds: [...a.collectedStarIds, action.star],
						activeStarId: null,
					},
				},
			};
		}
		case "continue":
			return state.rewarded ? { screen: map, save } : state;
	}
}
