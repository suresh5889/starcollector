import { afterEach, beforeEach, expect, test } from "vitest";
import {
	createProfile,
	mergeResults,
	persistResults,
	readResults,
	recordFinishedGame,
	resultsKey,
	writeResults,
} from "../src/profiles";

const memory = new Map<string, string>();

beforeEach(() => {
	memory.clear();
	Object.defineProperty(globalThis, "localStorage", {
		configurable: true,
		value: {
			getItem: (key: string) => memory.get(key) ?? null,
			setItem: (key: string, value: string) => {
				memory.set(key, String(value));
			},
			removeItem: (key: string) => {
				memory.delete(key);
			},
		},
	});
});

afterEach(() => {
	memory.clear();
});

test("stale leaderboard writers keep both finished games", () => {
	const profileA = createProfile("Fixture A", "girl");
	const profileB = createProfile("Fixture B", "boy");
	const store = { schemaVersion: 2 as const, profiles: [profileA, profileB] };
	writeResults([]);
	const loadedA = readResults();
	const loadedB = readResults();
	const finishedA = recordFinishedGame(
		store,
		loadedA,
		profileA,
		5,
		12000,
		"easy",
		10,
		"maths",
	);
	persistResults(finishedA.results);
	const finishedB = recordFinishedGame(
		store,
		loadedB,
		profileB,
		4,
		15000,
		"easy",
		20,
		"shapes",
	);
	const merged = persistResults(finishedB.results);
	expect(merged.map((result) => result.name).sort()).toEqual([
		"Fixture A",
		"Fixture B",
	]);
	expect(readResults()).toHaveLength(2);
	expect(localStorage.getItem(resultsKey)).toContain("Fixture A");
	expect(localStorage.getItem(resultsKey)).toContain("Fixture B");
});

test("stale deletion cannot resurrect another tab's results", () => {
	const profileA = createProfile("Fixture A", "girl");
	const profileB = createProfile("Fixture B", "boy");
	const first = recordFinishedGame(
		{ schemaVersion: 2, profiles: [profileA, profileB] },
		[],
		profileA,
		5,
		11000,
		"easy",
		11,
		"maths",
	);
	persistResults(first.results);
	const stale = readResults();
	persistResults(
		stale.filter((result) => result.profileId !== profileA.id),
		{ deletedProfileIds: [profileA.id] },
	);
	const second = recordFinishedGame(
		{ schemaVersion: 2, profiles: [profileB] },
		stale,
		profileB,
		3,
		14000,
		"medium",
		21,
		"logic",
	);
	const merged = persistResults(second.results);
	expect(merged.map((result) => result.profileId)).toEqual([profileB.id]);
	expect(
		mergeResults(stale, merged, {
			resultIds: [],
			profileIds: [profileA.id],
		}).some((result) => result.profileId === profileA.id),
	).toBe(false);
});
