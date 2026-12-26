import type { WorldId } from "./questions";

export const seedTypes = ["rose", "daisy", "sunflower"] as const;
export type SeedType = (typeof seedTypes)[number];

export const decorationIds = [
	"butterfly",
	"birdhouse",
	"stepping-stones",
] as const;
export type DecorationId = (typeof decorationIds)[number];

export const plotsPerPatch = 8;
export const maxPatches = 12;

export const seedLabels: Record<SeedType, string> = {
	rose: "Rose",
	daisy: "Daisy",
	sunflower: "Sunflower",
};

export const decorationUnlocks: Record<DecorationId, number> = {
	butterfly: 5,
	birdhouse: 10,
	"stepping-stones": 20,
};

export const decorationLabels: Record<DecorationId, string> = {
	butterfly: "Butterfly",
	birdhouse: "Birdhouse",
	"stepping-stones": "Stepping stones",
};

export type Plot =
	| { id: string; stage: "empty" }
	| { id: string; stage: "sprout" | "bloomed"; species: SeedType };

export type GardenPatch = {
	id: string;
	plots: Plot[];
	decorations: DecorationId[];
};

export type GardenState = {
	schemaVersion: 1;
	stars: number;
	seeds: Record<SeedType, number>;
	newRewards: number;
	patches: GardenPatch[];
	activePatchId: string;
	rewardedEvents: string[];
	celebratedUnlocks: DecorationId[];
	starterGiftGranted: boolean;
	revision: number;
};

export type GardenNotice = {
	message: string;
	awarded?: SeedType;
	unlock?: DecorationId;
};

function isSeedType(value: unknown): value is SeedType {
	return seedTypes.includes(value as SeedType);
}

function isDecorationId(value: unknown): value is DecorationId {
	return decorationIds.includes(value as DecorationId);
}

function asCount(value: unknown): number {
	return typeof value === "number" && Number.isInteger(value) && value >= 0
		? value
		: 0;
}

export function plotId(patchId: string, index: number): string {
	return `${patchId}-plot-${index + 1}`;
}

export function emptySeeds(): Record<SeedType, number> {
	return { rose: 0, daisy: 0, sunflower: 0 };
}

export function emptyPlots(patchId: string): Plot[] {
	return Array.from({ length: plotsPerPatch }, (_, index) => ({
		id: plotId(patchId, index),
		stage: "empty" as const,
	}));
}

export function createPatch(id: string): GardenPatch {
	return { id, plots: emptyPlots(id), decorations: [] };
}

export function emptyGarden(): GardenState {
	const patch = createPatch("patch-1");
	return {
		schemaVersion: 1,
		stars: 0,
		seeds: emptySeeds(),
		newRewards: 0,
		patches: [patch],
		activePatchId: patch.id,
		rewardedEvents: [],
		celebratedUnlocks: [],
		starterGiftGranted: false,
		revision: 0,
	};
}

export function seedTotal(garden: GardenState): number {
	return seedTypes.reduce((sum, species) => sum + garden.seeds[species], 0);
}

export function rewardEventKey(roundId: string, starId: number): string {
	return `${roundId}:${starId}`;
}

export function nextSeedType(newRewards: number): SeedType {
	return seedTypes[newRewards % seedTypes.length] as SeedType;
}

export function seedForWorld(
	world: WorldId | undefined,
	newRewards: number,
	legacyMixed = false,
): SeedType {
	if (!world || world === "rainbow" || legacyMixed)
		return nextSeedType(newRewards);
	if (world === "maths") return "sunflower";
	if (world === "shapes" || world === "words") return "daisy";
	if (world === "logic") return "rose";
	return nextSeedType(newRewards);
}

export function isPristineGarden(garden: GardenState): boolean {
	return (
		garden.stars === 0 &&
		garden.newRewards === 0 &&
		seedTotal(garden) === 0 &&
		garden.rewardedEvents.length === 0 &&
		garden.patches.every(
			(patch) =>
				patch.decorations.length === 0 &&
				patch.plots.every((plot) => plot.stage === "empty"),
		)
	);
}

export function unlockedDecorations(stars: number): DecorationId[] {
	return decorationIds.filter((id) => stars >= decorationUnlocks[id]);
}

export function starsUntilUnlock(stars: number, id: DecorationId): number {
	return Math.max(0, decorationUnlocks[id] - stars);
}

export function patchById(
	garden: GardenState,
	patchId: string,
): GardenPatch | undefined {
	return garden.patches.find((patch) => patch.id === patchId);
}

export function activePatch(garden: GardenState): GardenPatch {
	return patchById(garden, garden.activePatchId) ?? garden.patches[0];
}

export function patchIsFull(patch: GardenPatch): boolean {
	return patch.plots.every((plot) => plot.stage !== "empty");
}

export function latestPatch(garden: GardenState): GardenPatch {
	return garden.patches[garden.patches.length - 1] ?? garden.patches[0];
}

export function canAddPatch(garden: GardenState): boolean {
	return garden.patches.length < maxPatches && patchIsFull(latestPatch(garden));
}

export function gardenInstruction(
	garden: GardenState,
	selected: SeedType | null,
): string {
	const patch = activePatch(garden);
	const empty = patch.plots.some((plot) => plot.stage === "empty");
	const sprouts = patch.plots.some((plot) => plot.stage === "sprout");
	const blooms = patch.plots.some((plot) => plot.stage === "bloomed");
	if (seedTotal(garden) === 0 && empty)
		return "You have no seeds yet. Play to earn one!";
	if (selected && empty) return "Tap a spot to plant a seed!";
	if (!selected && seedTotal(garden) > 0 && empty)
		return "Tap a spot to plant a seed!";
	if (sprouts) return "Tap a sprout to water it.";
	if (!empty && canAddPatch(garden) && patch.id === latestPatch(garden).id)
		return "This patch is full. You can start a new patch.";
	if (!empty) return "This patch is full. Try another patch or a new one.";
	if (blooms && seedTotal(garden) === 0 && !empty)
		return "Look at your beautiful garden!";
	if (blooms && empty) return "Plant another seed, or play to earn more.";
	return "Play to earn seeds.";
}

function bump(garden: GardenState): GardenState {
	return { ...garden, revision: garden.revision + 1 };
}

export function applyStarReward(
	garden: GardenState,
	roundId: string,
	starId: number,
	world?: WorldId,
	legacyMixed = false,
): { garden: GardenState; awarded: SeedType | null; unlocks: DecorationId[] } {
	if (!roundId || starId < 1 || starId > 10)
		return { garden, awarded: null, unlocks: [] };
	const key = rewardEventKey(roundId, starId);
	if (garden.rewardedEvents.includes(key))
		return { garden, awarded: null, unlocks: [] };
	const awarded = seedForWorld(world, garden.newRewards, legacyMixed);
	const stars = garden.stars + 1;
	const before = new Set(unlockedDecorations(garden.stars));
	const unlocks = unlockedDecorations(stars).filter((id) => !before.has(id));
	return {
		awarded,
		unlocks,
		garden: bump({
			...garden,
			stars,
			newRewards: garden.newRewards + 1,
			seeds: { ...garden.seeds, [awarded]: garden.seeds[awarded] + 1 },
			rewardedEvents: [...garden.rewardedEvents, key],
		}),
	};
}

export function grantCollectedStars(
	garden: GardenState,
	roundId: string | undefined,
	collectedStarIds: readonly number[],
	world?: WorldId,
	legacyMixed = false,
): { garden: GardenState; awarded: SeedType | null; unlocks: DecorationId[] } {
	if (!roundId) return { garden, awarded: null, unlocks: [] };
	let next = garden;
	let awarded: SeedType | null = null;
	const unlocks: DecorationId[] = [];
	for (const starId of collectedStarIds) {
		const result = applyStarReward(next, roundId, starId, world, legacyMixed);
		next = result.garden;
		if (result.awarded) awarded = result.awarded;
		unlocks.push(...result.unlocks);
	}
	return { garden: next, awarded, unlocks };
}

export function markCelebrated(
	garden: GardenState,
	unlocks: readonly DecorationId[],
): GardenState {
	const next = [
		...new Set([...garden.celebratedUnlocks, ...unlocks]),
	] as DecorationId[];
	if (next.length === garden.celebratedUnlocks.length) return garden;
	return bump({ ...garden, celebratedUnlocks: next });
}

export function grantStarterGift(garden: GardenState): {
	garden: GardenState;
	granted: boolean;
} {
	if (garden.starterGiftGranted) return { garden, granted: false };
	if (!isPristineGarden(garden))
		return {
			garden: bump({ ...garden, starterGiftGranted: true }),
			granted: false,
		};
	return {
		granted: true,
		garden: bump({
			...garden,
			starterGiftGranted: true,
			seeds: { ...garden.seeds, rose: garden.seeds.rose + 1 },
		}),
	};
}

export function plantSeed(
	garden: GardenState,
	patchId: string,
	plotIdValue: string,
	species: SeedType,
): GardenState | null {
	if (!isSeedType(species) || garden.seeds[species] < 1) return null;
	const patch = patchById(garden, patchId);
	if (!patch || garden.activePatchId !== patchId) return null;
	const plot = patch.plots.find((entry) => entry.id === plotIdValue);
	if (plot?.stage !== "empty") return null;
	return bump({
		...garden,
		seeds: { ...garden.seeds, [species]: garden.seeds[species] - 1 },
		patches: garden.patches.map((entry) =>
			entry.id !== patchId
				? entry
				: {
						...entry,
						plots: entry.plots.map((item) =>
							item.id === plotIdValue
								? { id: item.id, stage: "sprout", species }
								: item,
						),
					},
		),
	});
}

export function waterPlot(
	garden: GardenState,
	patchId: string,
	plotIdValue: string,
): GardenState | null {
	const patch = patchById(garden, patchId);
	if (!patch || garden.activePatchId !== patchId) return null;
	const plot = patch.plots.find((entry) => entry.id === plotIdValue);
	if (plot?.stage !== "sprout") return null;
	return bump({
		...garden,
		patches: garden.patches.map((entry) =>
			entry.id !== patchId
				? entry
				: {
						...entry,
						plots: entry.plots.map((item) =>
							item.id === plotIdValue && item.stage === "sprout"
								? { id: item.id, stage: "bloomed", species: item.species }
								: item,
						),
					},
		),
	});
}

export function addPatch(garden: GardenState): GardenState | null {
	if (!canAddPatch(garden)) return null;
	const id = `patch-${garden.patches.length + 1}`;
	if (garden.patches.some((patch) => patch.id === id)) return null;
	const patch = createPatch(id);
	return bump({
		...garden,
		patches: [...garden.patches, patch],
		activePatchId: patch.id,
	});
}

export function selectPatch(
	garden: GardenState,
	patchId: string,
): GardenState | null {
	if (!patchById(garden, patchId) || garden.activePatchId === patchId)
		return garden.activePatchId === patchId ? garden : null;
	return bump({ ...garden, activePatchId: patchId });
}

export function toggleDecoration(
	garden: GardenState,
	patchId: string,
	decoration: DecorationId,
): GardenState | null {
	if (!isDecorationId(decoration)) return null;
	if (!unlockedDecorations(garden.stars).includes(decoration)) return null;
	const patch = patchById(garden, patchId);
	if (!patch) return null;
	const enabled = patch.decorations.includes(decoration);
	return bump({
		...garden,
		patches: garden.patches.map((entry) =>
			entry.id !== patchId
				? entry
				: {
						...entry,
						decorations: enabled
							? entry.decorations.filter((id) => id !== decoration)
							: [...entry.decorations, decoration],
					},
		),
	});
}

function readPlot(value: unknown, fallbackId: string): Plot {
	if (!value || typeof value !== "object")
		return { id: fallbackId, stage: "empty" };
	const data = value as { id?: unknown; stage?: unknown; species?: unknown };
	const id =
		typeof data.id === "string" && data.id.trim() ? data.id.trim() : fallbackId;
	if (data.stage === "sprout" || data.stage === "bloomed") {
		if (isSeedType(data.species))
			return { id, stage: data.stage, species: data.species };
	}
	return { id, stage: "empty" };
}

function readPatch(value: unknown, index: number, stars: number): GardenPatch {
	const fallbackId = `patch-${index + 1}`;
	if (!value || typeof value !== "object") return createPatch(fallbackId);
	const data = value as {
		id?: unknown;
		plots?: unknown;
		decorations?: unknown;
	};
	const id =
		typeof data.id === "string" && data.id.trim() ? data.id.trim() : fallbackId;
	const plots = emptyPlots(id);
	if (Array.isArray(data.plots)) {
		for (let i = 0; i < plotsPerPatch; i++) {
			plots[i] = readPlot(data.plots[i], plotId(id, i));
		}
	}
	const unlocked = new Set(unlockedDecorations(stars));
	const decorations = Array.isArray(data.decorations)
		? [
				...new Set(
					data.decorations.filter(
						(item): item is DecorationId =>
							isDecorationId(item) && unlocked.has(item),
					),
				),
			]
		: [];
	return { id, plots, decorations };
}

export function recoverGarden(value: unknown): GardenState {
	const fallback = emptyGarden();
	if (!value || typeof value !== "object") return fallback;
	const data = value as Partial<GardenState> & {
		seeds?: unknown;
		patches?: unknown;
		rewardedEvents?: unknown;
		celebratedUnlocks?: unknown;
		starterGiftGranted?: unknown;
	};
	const stars = asCount(data.stars);
	const seeds = emptySeeds();
	if (data.seeds && typeof data.seeds === "object") {
		const raw = data.seeds as Record<string, unknown>;
		for (const species of seedTypes) seeds[species] = asCount(raw[species]);
	}
	const patches = Array.isArray(data.patches)
		? data.patches
				.slice(0, maxPatches)
				.map((patch, index) => readPatch(patch, index, stars))
		: [];
	const unique: GardenPatch[] = [];
	const seen = new Set<string>();
	for (const patch of patches) {
		if (seen.has(patch.id)) continue;
		seen.add(patch.id);
		unique.push(patch);
	}
	if (unique.length === 0) unique.push(createPatch("patch-1"));
	const activePatchId =
		typeof data.activePatchId === "string" &&
		unique.some((patch) => patch.id === data.activePatchId)
			? data.activePatchId
			: unique[0].id;
	const rewardedEvents = Array.isArray(data.rewardedEvents)
		? [
				...new Set(
					data.rewardedEvents.filter(
						(item): item is string =>
							typeof item === "string" && Boolean(item.trim()),
					),
				),
			]
		: [];
	const celebratedUnlocks = Array.isArray(data.celebratedUnlocks)
		? [
				...new Set(
					data.celebratedUnlocks.filter((item): item is DecorationId =>
						isDecorationId(item),
					),
				),
			]
		: unlockedDecorations(stars);
	const recovered: GardenState = {
		schemaVersion: 1,
		stars,
		seeds,
		newRewards: asCount(data.newRewards),
		patches: unique,
		activePatchId,
		rewardedEvents,
		celebratedUnlocks,
		starterGiftGranted: data.starterGiftGranted === true,
		revision: asCount(data.revision),
	};
	if (!recovered.starterGiftGranted && !isPristineGarden(recovered))
		recovered.starterGiftGranted = true;
	return recovered;
}

export function migrateLegacyGarden(options: {
	gardenStars: number;
	collectedStarIds: readonly number[];
	roundId?: string;
}): GardenState {
	const collected = options.collectedStarIds.length;
	const credit = Math.min(
		5,
		Math.max(0, Math.max(options.gardenStars, collected)),
	);
	const garden = emptyGarden();
	const patch = garden.patches[0];
	for (let i = 0; i < credit; i++) {
		patch.plots[i] = {
			id: patch.plots[i].id,
			stage: "bloomed",
			species: seedTypes[i % seedTypes.length] as SeedType,
		};
	}
	const rewardedEvents =
		options.roundId && collected > 0
			? options.collectedStarIds.map((starId) =>
					rewardEventKey(options.roundId as string, starId),
				)
			: [];
	return {
		...garden,
		stars: credit,
		patches: [patch],
		rewardedEvents,
		celebratedUnlocks: unlockedDecorations(credit),
		starterGiftGranted: credit > 0,
	};
}

export function plotLabel(plot: Plot, index: number): string {
	const n = index + 1;
	if (plot.stage === "empty") return `Plot ${n}, empty`;
	const name = seedLabels[plot.species];
	if (plot.stage === "sprout") return `Plot ${n}, ${name} sprout, water`;
	return `Plot ${n}, ${name}`;
}
