import {
	emptyShownHistory,
	ensureRoundId,
	fresh,
	historyFromIds,
	legacyRoundId,
	restore,
	type Save,
	type ShownHistory,
	stars,
	storageKey,
} from "./game";
import {
	emptyGarden,
	type GardenState,
	migrateLegacyGarden,
	recoverGarden,
} from "./garden";
import {
	characterForGender,
	cleanPlayerName,
	type Gender,
	isGender,
} from "./player";
import {
	isWorldId,
	type Mode,
	modes,
	type Subject,
	subjects,
	type WorldId,
} from "./questions";

export const profilesKey = "star-collector:profiles";
export const resultsKey = "star-collector:results";
export const currentProfileKey = "star-collector:current-profile";
export const topCount = 5;

export type ShownByMode = Record<Mode, ShownHistory>;

export type Profile = {
	id: string;
	name: string;
	gender: Gender;
	save: Save;
	bestScore: number | null;
	bestTimeMs: number | null;
	shown: ShownByMode;
	preferredDifficulty: Mode;
	gardenStars: number;
	garden: GardenState;
};

export function emptyShown(): ShownByMode {
	return {
		easy: emptyShownHistory(),
		medium: emptyShownHistory(),
		hard: emptyShownHistory(),
	};
}

function asIds(value: unknown): string[] {
	if (!Array.isArray(value)) return [];
	return [
		...new Set(
			value.filter(
				(id): id is string => typeof id === "string" && Boolean(id.trim()),
			),
		),
	];
}

function readShown(value: unknown): ShownByMode {
	const shown = emptyShown();
	if (!value || typeof value !== "object") return shown;
	const data = value as Partial<Record<Mode, unknown>>;
	for (const mode of modes) {
		const entry = data[mode];
		if (Array.isArray(entry)) {
			shown[mode] = historyFromIds(asIds(entry));
			continue;
		}
		if (!entry || typeof entry !== "object") continue;
		const bySubject = entry as Partial<Record<Subject, unknown>>;
		for (const subject of subjects) {
			shown[mode][subject] = asIds(bySubject[subject]);
		}
	}
	return shown;
}

function shownIsEmpty(history: ShownHistory): boolean {
	return subjects.every((subject) => history[subject].length === 0);
}

function readGardenStars(value: unknown, save: Save): number {
	const collected = save.adventure?.collectedStarIds.length ?? 0;
	if (typeof value === "number" && Number.isInteger(value) && value >= 0)
		return Math.min(5, Math.max(value, collected));
	return collected;
}

function hasGardenPayload(value: unknown): boolean {
	return Boolean(value && typeof value === "object");
}

function readGarden(
	entry: { garden?: unknown },
	gardenStars: number,
	save: Save,
): GardenState {
	if (hasGardenPayload(entry.garden)) return recoverGarden(entry.garden);
	return migrateLegacyGarden({
		gardenStars,
		collectedStarIds: save.adventure?.collectedStarIds ?? [],
		roundId: save.adventure?.roundId,
	});
}

export type ProfileStore = {
	schemaVersion: 1 | 2;
	profiles: Profile[];
};

export type Result = {
	id: string;
	profileId: string;
	name: string;
	score: number;
	timeMs: number;
	mode: Mode;
	world: WorldId;
	finishedAt: number;
};

export const emptyStore: ProfileStore = { schemaVersion: 2, profiles: [] };

function newId(): string {
	return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function isMode(value: unknown): value is Mode {
	return modes.includes(value as Mode);
}

function readBest(value: unknown): number | null {
	return typeof value === "number" && Number.isFinite(value) && value >= 0
		? value
		: null;
}

export function restoreStore(raw: string | null): ProfileStore {
	if (!raw) return emptyStore;
	try {
		const data = JSON.parse(raw) as Partial<ProfileStore>;
		if (
			(data?.schemaVersion !== 1 && data?.schemaVersion !== 2) ||
			!Array.isArray(data.profiles)
		)
			return emptyStore;
		const profiles: Profile[] = [];
		const seen = new Set<string>();
		for (const entry of data.profiles) {
			if (!entry || typeof entry !== "object") continue;
			const id = typeof entry.id === "string" ? entry.id.trim() : "";
			const name = cleanPlayerName(
				typeof entry.name === "string" ? entry.name : "",
			);
			if (!id || seen.has(id) || !name || !isGender(entry.gender)) continue;
			seen.add(id);
			const restored = restore(JSON.stringify(entry.save ?? null));
			const shown = readShown(entry.shown);
			let adventure = restored.adventure;
			if (adventure && shownIsEmpty(shown[adventure.mode])) {
				shown[adventure.mode] = historyFromIds(
					adventure.assignments.map((assignment) => assignment.questionId),
				);
			}
			if (adventure) {
				adventure = ensureRoundId(adventure, legacyRoundId(id, adventure));
			}
			const save = {
				...restored,
				adventure,
				characterId: characterForGender(entry.gender),
			};
			const gardenStars = readGardenStars(entry.gardenStars, save);
			const garden = readGarden(entry, gardenStars, save);
			profiles.push({
				id,
				name,
				gender: entry.gender,
				save,
				bestScore: readBest(entry.bestScore),
				bestTimeMs: readBest(entry.bestTimeMs),
				shown,
				preferredDifficulty: modes.includes(
					(entry as { preferredDifficulty?: Mode }).preferredDifficulty as Mode,
				)
					? (entry as { preferredDifficulty: Mode }).preferredDifficulty
					: (adventure?.mode ?? "easy"),
				gardenStars: garden.stars,
				garden,
			});
		}
		return { schemaVersion: 2, profiles };
	} catch {
		return emptyStore;
	}
}

export function restoreResults(raw: string | null): Result[] {
	if (!raw) return [];
	try {
		const data = JSON.parse(raw);
		if (!Array.isArray(data)) return [];
		const results: Result[] = [];
		for (const entry of data) {
			if (!entry || typeof entry !== "object") continue;
			const id = typeof entry.id === "string" ? entry.id.trim() : "";
			const profileId =
				typeof entry.profileId === "string" ? entry.profileId.trim() : "";
			const name = cleanPlayerName(
				typeof entry.name === "string" ? entry.name : "",
			);
			const score = entry.score;
			const timeMs = entry.timeMs;
			const finishedAt = entry.finishedAt;
			if (
				!id ||
				!profileId ||
				!name ||
				!isMode(entry.mode) ||
				typeof score !== "number" ||
				!Number.isInteger(score) ||
				score < 0 ||
				score > stars.length ||
				typeof timeMs !== "number" ||
				!Number.isFinite(timeMs) ||
				timeMs < 0 ||
				typeof finishedAt !== "number" ||
				!Number.isFinite(finishedAt)
			)
				continue;
			results.push({
				id,
				profileId,
				name,
				score,
				timeMs,
				mode: entry.mode,
				world: isWorldId(entry.world) ? entry.world : "rainbow",
				finishedAt,
			});
		}
		return results;
	} catch {
		return [];
	}
}

export function rankResults(results: Result[]): Result[] {
	return [...results].sort(
		(a, b) =>
			b.score - a.score || a.timeMs - b.timeMs || a.finishedAt - b.finishedAt,
	);
}

export function topResults(
	results: Result[],
	count = topCount,
	mode?: Mode,
	world?: WorldId,
): Result[] {
	const pool = results.filter(
		(result) =>
			(!mode || result.mode === mode) && (!world || result.world === world),
	);
	return rankResults(pool).slice(0, count);
}

export function formatTime(timeMs: number): string {
	const total = Math.max(0, Math.round(timeMs / 1000));
	const minutes = Math.floor(total / 60);
	const seconds = total % 60;
	return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export function betterResult(
	score: number,
	timeMs: number,
	bestScore: number | null,
	bestTimeMs: number | null,
): boolean {
	if (bestScore === null || bestTimeMs === null) return true;
	return score > bestScore || (score === bestScore && timeMs < bestTimeMs);
}

export function createProfile(
	name: string,
	gender: Gender,
	save: Save = fresh,
): Profile {
	const id = newId();
	const adventure = save.adventure
		? ensureRoundId(save.adventure, legacyRoundId(id, save.adventure))
		: null;
	const nextSave = {
		...save,
		adventure,
		characterId: characterForGender(gender),
	};
	const collected = adventure?.collectedStarIds ?? [];
	const garden =
		collected.length > 0
			? migrateLegacyGarden({
					gardenStars: collected.length,
					collectedStarIds: collected,
					roundId: adventure?.roundId,
				})
			: emptyGarden();
	return {
		id,
		name: cleanPlayerName(name),
		gender,
		save: nextSave,
		bestScore: null,
		bestTimeMs: null,
		shown: emptyShown(),
		preferredDifficulty: "easy",
		gardenStars: garden.stars,
		garden,
	};
}

export function readProfileStore(): ProfileStore {
	try {
		return restoreStore(localStorage.getItem(profilesKey));
	} catch {
		return emptyStore;
	}
}

export function writeProfileStore(store: ProfileStore): void {
	localStorage.setItem(
		profilesKey,
		JSON.stringify({ ...store, schemaVersion: 2 }),
	);
}

export function mergeProfileStores(
	incoming: ProfileStore,
	stored: ProfileStore,
	currentId: string,
	previousIds: readonly string[] = incoming.profiles.map(
		(profile) => profile.id,
	),
): ProfileStore {
	const incomingIds = new Set(incoming.profiles.map((profile) => profile.id));
	const deleted = new Set(previousIds.filter((id) => !incomingIds.has(id)));
	const storedById = new Map(
		stored.profiles
			.filter((profile) => !deleted.has(profile.id))
			.map((profile) => [profile.id, profile]),
	);
	const merged: Profile[] = [];
	const seen = new Set<string>();
	for (const profile of stored.profiles) {
		if (deleted.has(profile.id) || seen.has(profile.id)) continue;
		if (profile.id !== currentId) {
			merged.push(profile);
			seen.add(profile.id);
			continue;
		}
		const next = incoming.profiles.find((entry) => entry.id === currentId);
		if (!next) {
			merged.push(profile);
			seen.add(profile.id);
			continue;
		}
		merged.push(
			profile.garden.revision > next.garden.revision ? profile : next,
		);
		seen.add(profile.id);
	}
	for (const profile of incoming.profiles) {
		if (seen.has(profile.id) || deleted.has(profile.id)) continue;
		merged.push(storedById.get(profile.id) ?? profile);
		seen.add(profile.id);
	}
	return { schemaVersion: 2, profiles: merged };
}

export function persistProfileStore(
	store: ProfileStore,
	currentId: string,
	previousIds?: readonly string[],
): ProfileStore {
	let stored = emptyStore;
	try {
		stored = restoreStore(localStorage.getItem(profilesKey));
	} catch {
		stored = emptyStore;
	}
	const merged = mergeProfileStores(store, stored, currentId, previousIds);
	writeProfileStore(merged);
	return merged;
}

export const resultsTombstoneKey = "star-collector:results-tombstones";
export const resultsLockKey = "star-collector:results-lock";

type ResultTombstones = {
	resultIds: string[];
	profileIds: string[];
};

function asIdList(value: unknown): string[] {
	if (!Array.isArray(value)) return [];
	return [
		...new Set(
			value.filter(
				(id): id is string => typeof id === "string" && Boolean(id.trim()),
			),
		),
	];
}

export function readResultTombstones(): ResultTombstones {
	try {
		const raw = localStorage.getItem(resultsTombstoneKey);
		if (!raw) return { resultIds: [], profileIds: [] };
		const data = JSON.parse(raw) as Partial<ResultTombstones>;
		return {
			resultIds: asIdList(data.resultIds),
			profileIds: asIdList(data.profileIds),
		};
	} catch {
		return { resultIds: [], profileIds: [] };
	}
}

function writeResultTombstones(next: ResultTombstones): void {
	localStorage.setItem(resultsTombstoneKey, JSON.stringify(next));
}

export function mergeResults(
	incoming: Result[],
	stored: Result[],
	tombstones: ResultTombstones = { resultIds: [], profileIds: [] },
): Result[] {
	const deletedResults = new Set(tombstones.resultIds);
	const deletedProfiles = new Set(tombstones.profileIds);
	const byId = new Map<string, Result>();
	for (const result of [...stored, ...incoming]) {
		if (deletedResults.has(result.id) || deletedProfiles.has(result.profileId))
			continue;
		const previous = byId.get(result.id);
		if (!previous || result.finishedAt >= previous.finishedAt)
			byId.set(result.id, result);
	}
	return [...byId.values()];
}

function sameResultIds(left: Result[], right: Result[]): boolean {
	if (left.length !== right.length) return false;
	const ids = new Set(left.map((result) => result.id));
	return right.every((result) => ids.has(result.id));
}

function withResultsLock<T>(work: () => T): T {
	const token = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
	const started = Date.now();
	let locked = false;
	while (Date.now() - started < 400) {
		try {
			const current = localStorage.getItem(resultsLockKey);
			if (!current) {
				localStorage.setItem(resultsLockKey, token);
				if (localStorage.getItem(resultsLockKey) === token) {
					locked = true;
					break;
				}
			}
		} catch {
			break;
		}
		const waitUntil = Date.now() + 5;
		while (Date.now() < waitUntil) {
			/* serialize concurrent tab writes */
		}
	}
	try {
		return work();
	} finally {
		if (locked) {
			try {
				if (localStorage.getItem(resultsLockKey) === token)
					localStorage.removeItem(resultsLockKey);
			} catch {
				/* The next writer can overwrite a stale lock. */
			}
		}
	}
}

export function readResults(): Result[] {
	try {
		return restoreResults(localStorage.getItem(resultsKey));
	} catch {
		return [];
	}
}

export function writeResults(results: Result[]): void {
	localStorage.setItem(resultsKey, JSON.stringify(results));
}

export function persistResults(
	incoming: Result[],
	options?: {
		deletedProfileIds?: readonly string[];
		deletedResultIds?: readonly string[];
	},
): Result[] {
	return withResultsLock(() => {
		if (
			options?.deletedProfileIds?.length ||
			options?.deletedResultIds?.length
		) {
			const current = readResultTombstones();
			writeResultTombstones({
				resultIds: [
					...new Set([
						...current.resultIds,
						...(options.deletedResultIds ?? []),
					]),
				],
				profileIds: [
					...new Set([
						...current.profileIds,
						...(options.deletedProfileIds ?? []),
					]),
				],
			});
		}
		let nextIncoming = incoming;
		let merged = incoming;
		for (let attempt = 0; attempt < 8; attempt++) {
			const stored = readResults();
			merged = mergeResults(nextIncoming, stored, readResultTombstones());
			writeResults(merged);
			const verified = readResults();
			if (sameResultIds(verified, merged)) return verified;
			nextIncoming = mergeResults(merged, verified, readResultTombstones());
		}
		return merged;
	});
}

export function readCurrentProfileId(): string {
	try {
		return sessionStorage.getItem(currentProfileKey) ?? "";
	} catch {
		return "";
	}
}

export function writeCurrentProfileId(id: string): void {
	try {
		if (id) sessionStorage.setItem(currentProfileKey, id);
		else sessionStorage.removeItem(currentProfileKey);
	} catch {
		// The in-memory selection still works for this visit.
	}
}

export function readLegacySave(): Save {
	try {
		return restore(localStorage.getItem(storageKey));
	} catch {
		return fresh;
	}
}

export function deleteProfile(
	store: ProfileStore,
	results: Result[],
	profileId: string,
): { store: ProfileStore; results: Result[] } {
	return {
		store: {
			schemaVersion: 2,
			profiles: store.profiles.filter((profile) => profile.id !== profileId),
		},
		results: results.filter((result) => result.profileId !== profileId),
	};
}

export function recordFinishedGame(
	store: ProfileStore,
	results: Result[],
	profile: Profile,
	score: number,
	timeMs: number,
	mode: Mode,
	finishedAt: number,
	world: WorldId = "rainbow",
): { store: ProfileStore; results: Result[] } {
	const result: Result = {
		id: newId(),
		profileId: profile.id,
		name: profile.name,
		score,
		timeMs,
		mode,
		world,
		finishedAt,
	};
	const nextResults = [...results, result];
	const nextStore: ProfileStore = {
		schemaVersion: 2,
		profiles: store.profiles.map((entry) =>
			entry.id === profile.id &&
			betterResult(score, timeMs, entry.bestScore, entry.bestTimeMs)
				? { ...entry, bestScore: score, bestTimeMs: timeMs }
				: entry,
		),
	};
	return { store: nextStore, results: nextResults };
}
