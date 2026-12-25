import { expect, test } from "vitest";
import { createAdventure, fresh, reduce } from "../src/game";
import { gardenBloomCount, gardenSlots } from "../src/Pictures";
import { createProfile, restoreStore } from "../src/profiles";
import { bank } from "../src/questions";

test("more stars bloom more garden flowers, from none to a full bed", () => {
	expect(gardenBloomCount(0)).toBe(0);
	expect(gardenBloomCount(1)).toBe(3);
	expect(gardenBloomCount(2)).toBe(6);
	expect(gardenBloomCount(3)).toBe(9);
	expect(gardenBloomCount(4)).toBe(12);
	expect(gardenBloomCount(5)).toBe(gardenSlots);
	expect(gardenBloomCount(9)).toBe(gardenSlots);
});

test("Home keeps collected stars so My Garden can still show them", () => {
	let state = reduce(
		{ screen: "welcome", save: { ...fresh, characterId: "nila" } },
		{ type: "start", adventure: createAdventure(null, "easy") },
	);
	const adventure = state.save.adventure;
	if (!adventure) throw new Error("No adventure");
	for (const { starId, questionId } of adventure.assignments) {
		state = reduce(state, { type: "open", star: starId });
		state = reduce(state, {
			type: "answer",
			star: starId,
			option: bank.get(questionId)?.correct as string,
		});
		state = reduce(state, { type: "continue" });
	}
	expect(state.save.adventure?.collectedStarIds).toEqual([1, 2, 3, 4, 5]);
	const home = reduce(state, { type: "home" });
	expect(home.screen).toBe("welcome");
	expect(home.save.adventure?.collectedStarIds).toEqual([1, 2, 3, 4, 5]);
	const garden = reduce(home, { type: "flowers" });
	expect(garden.screen).toBe("flowers");
	expect(garden.save.adventure?.collectedStarIds).toHaveLength(5);
});

test("profile garden stars survive restore after a finished adventure", () => {
	const adventure = createAdventure(null, "easy");
	adventure.collectedStarIds = [1, 2, 3, 4, 5];
	adventure.resolvedStarIds = [1, 2, 3, 4, 5];
	const profile = createProfile("Maya", "girl", {
		...fresh,
		adventure,
	});
	profile.gardenStars = 5;
	const store = restoreStore(
		JSON.stringify({ schemaVersion: 1, profiles: [profile] }),
	);
	expect(store.profiles[0]?.gardenStars).toBe(5);
	expect(store.profiles[0]?.save.adventure?.collectedStarIds).toEqual([
		1, 2, 3, 4, 5,
	]);
});
