import { expect, test } from "vitest";
import { createAdventure, fresh, legacyRoundId, reduce } from "../src/game";
import {
	addPatch,
	applyStarReward,
	canAddPatch,
	emptyGarden,
	grantCollectedStars,
	migrateLegacyGarden,
	plantSeed,
	recoverGarden,
	seedTotal,
	toggleDecoration,
	waterPlot,
} from "../src/garden";
import {
	createProfile,
	mergeProfileStores,
	restoreStore,
} from "../src/profiles";
import { bank } from "../src/questions";

test("a new garden starts empty with one patch of eight plots", () => {
	const garden = emptyGarden();
	expect(garden.stars).toBe(0);
	expect(seedTotal(garden)).toBe(0);
	expect(garden.patches).toHaveLength(1);
	expect(garden.patches[0]?.plots).toHaveLength(8);
	expect(garden.patches[0]?.plots.every((plot) => plot.stage === "empty")).toBe(
		true,
	);
	expect(garden.starterGiftGranted).toBe(false);
});

test("a newly collected star grants one cycling seed exactly once", () => {
	let garden = emptyGarden();
	const first = applyStarReward(garden, "round-a", 1);
	expect(first.awarded).toBe("rose");
	expect(first.garden.stars).toBe(1);
	expect(first.garden.seeds.rose).toBe(1);
	garden = first.garden;
	const again = applyStarReward(garden, "round-a", 1);
	expect(again.awarded).toBeNull();
	expect(again.garden.seeds.rose).toBe(1);
	expect(again.garden.stars).toBe(1);
	const second = applyStarReward(garden, "round-a", 2);
	expect(second.awarded).toBe("daisy");
	const third = applyStarReward(second.garden, "round-a", 3);
	expect(third.awarded).toBe("sunflower");
	const replay = applyStarReward(third.garden, "round-b", 1);
	expect(replay.awarded).toBe("rose");
	expect(replay.garden.stars).toBe(4);
	const tenth = applyStarReward(replay.garden, "round-c", 10);
	expect(tenth.awarded).toBe("daisy");
	expect(tenth.garden.stars).toBe(5);
	expect(applyStarReward(tenth.garden, "round-c", 11).awarded).toBeNull();
});

test("planting, watering and blooming keep inventory honest", () => {
	let garden = applyStarReward(emptyGarden(), "round-a", 1).garden;
	const plot = garden.patches[0]?.plots[1];
	if (!plot) throw new Error("missing plot");
	const planted = plantSeed(garden, "patch-1", plot.id, "rose");
	expect(planted?.seeds.rose).toBe(0);
	expect(planted?.patches[0]?.plots[1]).toMatchObject({
		stage: "sprout",
		species: "rose",
	});
	garden = planted ?? garden;
	expect(plantSeed(garden, "patch-1", plot.id, "rose")).toBeNull();
	const bloomed = waterPlot(garden, "patch-1", plot.id);
	expect(bloomed?.patches[0]?.plots[1]).toMatchObject({
		stage: "bloomed",
		species: "rose",
	});
	expect(bloomed?.seeds.rose).toBe(0);
	expect(waterPlot(bloomed ?? garden, "patch-1", plot.id)).toBeNull();
});

test("a full patch can grow a second patch without losing plants", () => {
	let garden = emptyGarden();
	for (let star = 1; star <= 5; star++)
		garden = applyStarReward(garden, "round-a", star).garden;
	for (let star = 1; star <= 3; star++)
		garden = applyStarReward(garden, "round-b", star).garden;
	expect(seedTotal(garden)).toBe(8);
	for (const plot of garden.patches[0]?.plots ?? []) {
		const species =
			garden.seeds.rose > 0
				? "rose"
				: garden.seeds.daisy > 0
					? "daisy"
					: "sunflower";
		garden = plantSeed(garden, "patch-1", plot.id, species) ?? garden;
	}
	expect(canAddPatch(garden)).toBe(true);
	const expanded = addPatch(garden);
	expect(expanded?.patches).toHaveLength(2);
	expect(expanded?.activePatchId).toBe("patch-2");
	expect(
		expanded?.patches[0]?.plots.every((plot) => plot.stage === "sprout"),
	).toBe(true);
	expect(addPatch(expanded ?? garden)).toBeNull();
});

test("decorations unlock from garden stars and toggle without spending them", () => {
	let garden = emptyGarden();
	for (let i = 1; i <= 5; i++)
		garden = applyStarReward(garden, `round-${i}`, 1).garden;
	expect(garden.stars).toBe(5);
	const on = toggleDecoration(garden, "patch-1", "butterfly");
	expect(on?.patches[0]?.decorations).toEqual(["butterfly"]);
	expect(on?.stars).toBe(5);
	expect(toggleDecoration(garden, "patch-1", "birdhouse")).toBeNull();
});

test("legacy profiles migrate blooms and do not re-award collected stars", () => {
	const adventure = createAdventure(null, "easy");
	adventure.collectedStarIds = [1, 2, 3];
	adventure.resolvedStarIds = [1, 2, 3];
	const profile = createProfile("Maya", "girl", { ...fresh, adventure });
	expect(profile.garden.stars).toBe(3);
	expect(profile.garden.seeds).toEqual({ rose: 0, daisy: 0, sunflower: 0 });
	expect(
		profile.garden.patches[0]?.plots.filter((plot) => plot.stage === "bloomed"),
	).toHaveLength(3);
	const store = restoreStore(
		JSON.stringify({
			schemaVersion: 1,
			profiles: [
				{
					...profile,
					garden: undefined,
					gardenStars: 3,
					save: {
						...profile.save,
						adventure: { ...adventure, roundId: undefined },
					},
				},
			],
		}),
	);
	const migrated = store.profiles[0];
	expect(store.schemaVersion).toBe(2);
	expect(migrated?.garden.stars).toBe(3);
	expect(migrated?.garden.newRewards).toBe(0);
	expect(seedTotal(migrated?.garden ?? emptyGarden())).toBe(0);
	const roundId = migrated?.save.adventure?.roundId;
	expect(roundId).toBeTruthy();
	const again = grantCollectedStars(
		migrated?.garden ?? emptyGarden(),
		roundId,
		[1, 2, 3],
	);
	expect(again.awarded).toBeNull();
	expect(again.garden.stars).toBe(3);
	const next = applyStarReward(again.garden, roundId ?? "", 4);
	expect(next.awarded).toBe("rose");
	expect(next.garden.stars).toBe(4);
	const restored = restoreStore(JSON.stringify(store));
	expect(restored.profiles[0]?.garden.stars).toBe(3);
	expect(
		restored.profiles[0]?.garden.patches[0]?.plots.filter(
			(plot) => plot.stage === "bloomed",
		),
	).toHaveLength(3);
});

test("corrupt garden data recovers without dropping the profile", () => {
	const profile = createProfile("Ravi", "boy");
	const store = restoreStore(
		JSON.stringify({
			schemaVersion: 2,
			profiles: [
				{
					...profile,
					garden: {
						stars: -4,
						seeds: { rose: 2, daisy: "nope", sunflower: 1 },
						patches: [{ id: "patch-1", plots: [{ stage: "bloomed" }] }],
					},
				},
			],
		}),
	);
	expect(store.profiles).toHaveLength(1);
	expect(store.profiles[0]?.name).toBe("Ravi");
	expect(store.profiles[0]?.garden.stars).toBe(0);
	expect(store.profiles[0]?.garden.seeds.rose).toBe(2);
	expect(store.profiles[0]?.garden.patches[0]?.plots).toHaveLength(8);
});

test("stale writes keep another profile garden and a newer revision", () => {
	const maya = createProfile("Maya", "girl");
	const ravi = createProfile("Ravi", "boy");
	const planted = plantSeed(
		applyStarReward(ravi.garden, "r", 1).garden,
		"patch-1",
		ravi.garden.patches[0]?.plots[0]?.id ?? "",
		"rose",
	);
	const latestRavi = { ...ravi, garden: planted ?? ravi.garden };
	const stored = { schemaVersion: 2 as const, profiles: [maya, latestRavi] };
	const stale = {
		schemaVersion: 2 as const,
		profiles: [maya, ravi],
	};
	const merged = mergeProfileStores(stale, stored, maya.id, [maya.id, ravi.id]);
	expect(
		merged.profiles.find((profile) => profile.id === ravi.id)?.garden,
	).toEqual(latestRavi.garden);
	const newerMaya = {
		...maya,
		garden: applyStarReward(maya.garden, "m", 1).garden,
	};
	const conflict = mergeProfileStores(
		{ schemaVersion: 2, profiles: [maya, latestRavi] },
		{ schemaVersion: 2, profiles: [newerMaya, latestRavi] },
		maya.id,
	);
	expect(conflict.profiles[0]?.garden.stars).toBe(1);
});

test("Home keeps collected stars so My Garden can still open", () => {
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
	const home = reduce(state, { type: "home" });
	expect(home.screen).toBe("welcome");
	const garden = reduce(home, { type: "flowers" });
	expect(garden.screen).toBe("flowers");
	expect(garden.save.adventure?.collectedStarIds).toHaveLength(10);
});

test("My Garden opens before the first adventure", () => {
	const garden = reduce(
		{ screen: "welcome", save: { ...fresh, characterId: "nila" } },
		{ type: "flowers" },
	);
	expect(garden.screen).toBe("flowers");
	expect(reduce(garden, { type: "back" }).screen).toBe("welcome");
	expect(reduce(garden, { type: "home" }).screen).toBe("welcome");
});

test("legacy round IDs stay stable for the same adventure", () => {
	const adventure = createAdventure(null, "easy");
	expect(legacyRoundId("p1", adventure)).toBe(legacyRoundId("p1", adventure));
	expect(
		migrateLegacyGarden({ gardenStars: 0, collectedStarIds: [] }).stars,
	).toBe(0);
	expect(recoverGarden(null).patches[0]?.plots).toHaveLength(8);
});
