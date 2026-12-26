import { expect, test } from "vitest";
import { fresh } from "../src/game";
import {
	betterResult,
	createProfile,
	deleteProfile,
	formatTime,
	rankResults,
	recordFinishedGame,
	restoreResults,
	restoreStore,
	topResults,
} from "../src/profiles";

test("profiles keep a cleaned name, gender avatar and independent saves", () => {
	const maya = createProfile("  Maya  ", "girl", fresh);
	const ravi = createProfile("Ravi", "boy", fresh);
	expect(maya.name).toBe("Maya");
	expect(maya.gender).toBe("girl");
	expect(maya.save.characterId).toBe("nila");
	expect(ravi.save.characterId).toBe("rio");
	const store = restoreStore(
		JSON.stringify({ schemaVersion: 1, profiles: [maya, ravi] }),
	);
	expect(store.profiles.map((profile) => profile.name)).toEqual([
		"Maya",
		"Ravi",
	]);
	expect(restoreStore("{")).toEqual({ schemaVersion: 2, profiles: [] });
	expect(store.schemaVersion).toBe(2);
	expect(store.profiles[0]?.garden.stars).toBe(0);
	expect(store.profiles[0]?.garden.patches[0]?.plots).toHaveLength(8);
});

test("finished games rank by stars, then faster time, and keep a top 5", () => {
	const results = restoreResults(
		JSON.stringify([
			{
				id: "a",
				profileId: "1",
				name: "Maya",
				score: 4,
				timeMs: 20000,
				mode: "easy",
				finishedAt: 1,
			},
			{
				id: "b",
				profileId: "2",
				name: "Ravi",
				score: 5,
				timeMs: 40000,
				mode: "hard",
				finishedAt: 2,
			},
			{
				id: "c",
				profileId: "1",
				name: "Maya",
				score: 5,
				timeMs: 18000,
				mode: "medium",
				finishedAt: 3,
			},
			{
				id: "d",
				profileId: "3",
				name: "Asha",
				score: 3,
				timeMs: 9000,
				mode: "easy",
				finishedAt: 4,
			},
			{
				id: "e",
				profileId: "2",
				name: "Ravi",
				score: 2,
				timeMs: 8000,
				mode: "easy",
				finishedAt: 5,
			},
			{
				id: "f",
				profileId: "4",
				name: "Dev",
				score: 1,
				timeMs: 7000,
				mode: "easy",
				finishedAt: 6,
			},
		]),
	);
	expect(rankResults(results).map((result) => result.id)).toEqual([
		"c",
		"b",
		"a",
		"d",
		"e",
		"f",
	]);
	expect(topResults(results).map((result) => result.name)).toEqual([
		"Maya",
		"Ravi",
		"Maya",
		"Asha",
		"Ravi",
	]);
	expect(topResults(results, 5, "easy").map((result) => result.id)).toEqual([
		"a",
		"d",
		"e",
		"f",
	]);
	expect(topResults(results, 5, "hard").map((result) => result.id)).toEqual([
		"b",
	]);
	expect(topResults(results, 5, "medium").map((result) => result.id)).toEqual([
		"c",
	]);
	expect(formatTime(18000)).toBe("0:18");
	expect(formatTime(75000)).toBe("1:15");
	expect(betterResult(5, 18000, 5, 40000)).toBe(true);
	expect(betterResult(4, 1000, 5, 40000)).toBe(false);
	expect(
		restoreResults(
			JSON.stringify([
				{
					id: "ten",
					profileId: "1",
					name: "Maya",
					score: 10,
					timeMs: 20000,
					mode: "easy",
					finishedAt: 7,
				},
				{
					id: "eleven",
					profileId: "1",
					name: "Maya",
					score: 11,
					timeMs: 20000,
					mode: "easy",
					finishedAt: 8,
				},
			]),
		).map((result) => result.id),
	).toEqual(["ten"]);
});

test("a finished game updates that profile’s best score and time", () => {
	const maya = createProfile("Maya", "girl");
	const first = recordFinishedGame(
		{ schemaVersion: 2, profiles: [maya] },
		[],
		maya,
		4,
		30000,
		"easy",
		10,
	);
	expect(first.store.profiles[0].bestScore).toBe(4);
	expect(first.store.profiles[0].bestTimeMs).toBe(30000);
	const second = recordFinishedGame(
		first.store,
		first.results,
		first.store.profiles[0],
		4,
		21000,
		"medium",
		20,
	);
	expect(second.store.profiles[0].bestScore).toBe(4);
	expect(second.store.profiles[0].bestTimeMs).toBe(21000);
	expect(second.results).toHaveLength(2);
});

test("deleting a profile removes its save and results and keeps the others", () => {
	const maya = createProfile("Maya", "girl");
	const ravi = createProfile("Ravi", "boy");
	const store = { schemaVersion: 2 as const, profiles: [maya, ravi] };
	const results = [
		{
			id: "a",
			profileId: maya.id,
			name: maya.name,
			score: 5,
			timeMs: 18000,
			mode: "easy" as const,
			world: "rainbow" as const,
			finishedAt: 1,
		},
		{
			id: "b",
			profileId: ravi.id,
			name: ravi.name,
			score: 4,
			timeMs: 20000,
			mode: "medium" as const,
			world: "rainbow" as const,
			finishedAt: 2,
		},
	];
	const next = deleteProfile(store, results, maya.id);
	expect(next.store.profiles.map((profile) => profile.name)).toEqual(["Ravi"]);
	expect(next.results.map((result) => result.name)).toEqual(["Ravi"]);
	expect(store.profiles).toHaveLength(2);
	expect(results).toHaveLength(2);
});
