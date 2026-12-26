import {
	type FormEvent,
	useCallback,
	useEffect,
	useLayoutEffect,
	useReducer,
	useRef,
	useState,
} from "react";
import { createRoot } from "react-dom/client";
import { Challenge } from "./Challenge";
import {
	createAdventure,
	ensureRoundId,
	fresh,
	legacyRoundId,
	nextShownHistory,
	reduce,
	stars,
} from "./game";
import {
	addPatch,
	type DecorationId,
	type GardenState,
	grantCollectedStars,
	grantStarterGift,
	markCelebrated,
	plantSeed,
	type SeedType,
	seedLabels,
	selectPatch,
	toggleDecoration,
	waterPlot,
} from "./garden";
import { LearningWorlds } from "./LearningWorlds";
import { MyGarden } from "./MyGarden";
import { Art, Explorer, FlowerBed, Icon, Plant, Sparkles } from "./Pictures";
import {
	characterForGender,
	cleanPlayerName,
	type Gender,
	maxPlayerName,
	possessive,
} from "./player";
import {
	createProfile,
	deleteProfile,
	formatTime,
	type Profile,
	type ProfileStore,
	persistProfileStore,
	persistResults,
	profilesKey,
	type Result,
	readCurrentProfileId,
	readLegacySave,
	readProfileStore,
	readResults,
	recordFinishedGame,
	resultsKey,
	topCount,
	topResults,
	writeCurrentProfileId,
} from "./profiles";
import {
	type Mode,
	modes,
	type WorldId,
	worldIds,
	worldLabels,
} from "./questions";
import { useSound } from "./SoundControl";
import "@fontsource/fredoka/latin-700.css";
import "./style.css";

const modeLabels: Record<Mode, { title: string; ages: string }> = {
	easy: { title: "Easy", ages: "Ages 3–5" },
	medium: { title: "Medium", ages: "Ages 5–8" },
	hard: { title: "Hard", ages: "Ages 9+" },
};

function Trail({
	collected,
	resolved,
	open,
}: {
	collected: number[];
	resolved: number[];
	open: (star: number) => void;
}) {
	return (
		<div className="trail">
			{stars.map((star) => {
				const won = collected.includes(star);
				const missed = resolved.includes(star) && !won;
				const ready = star === resolved.length + 1;
				const status = ready
					? "Ready"
					: won
						? "Collected"
						: missed
							? "Missed"
							: "Locked";
				return (
					<button
						key={star}
						type="button"
						className={`node ${status}`}
						disabled={!ready}
						aria-label={`Star ${star}: ${status}`}
						onClick={() => open(star)}
					>
						<Art className="stone" name="stone" />
						<Art className="token" name="star" />
						{ready && (
							<>
								<Sparkles />
								<span className="tag">Ready</span>
							</>
						)}
						{won && (
							<>
								<Plant star={star} />
								<Icon name="check" />
							</>
						)}
						{missed && <span className="tag">Missed</span>}
						{!ready && !won && !missed && <Icon name="lock" />}
					</button>
				);
			})}
		</div>
	);
}

function initialProfile(): {
	store: ProfileStore;
	results: Result[];
	current: Profile | null;
} {
	const store = readProfileStore();
	const results = readResults();
	const current =
		store.profiles.find((profile) => profile.id === readCurrentProfileId()) ??
		null;
	return { store, results, current };
}

function App() {
	const boot = useRef(initialProfile());
	const [store, setStore] = useState(boot.current.store);
	const [results, setResults] = useState(boot.current.results);
	const [currentId, setCurrentId] = useState(boot.current.current?.id ?? "");
	const current =
		store.profiles.find((profile) => profile.id === currentId) ?? null;
	const [state, send] = useReducer(reduce, undefined, () => ({
		screen: "welcome" as const,
		save: boot.current.current?.save ?? fresh,
	}));
	const { save, screen, rewarded, missed, wrong } = state;
	const sound = useSound(state);
	const { adventure } = save;
	const collected = adventure?.collectedStarIds ?? [];
	const resolved = adventure?.resolvedStarIds ?? [];
	const count = collected.length;
	const garden = current?.garden;
	const done = resolved.length;
	const star = rewarded ?? missed ?? done + 1;
	const [unsaved, warn] = useState(false);
	const playerName = current?.name ?? "";
	const gender = current?.gender ?? "";
	const [draftName, setDraftName] = useState("");
	const [pendingName, setPendingName] = useState("");
	const [creating, setCreating] = useState(
		() => boot.current.store.profiles.length === 0,
	);
	const [picking, setPicking] = useState(
		() =>
			boot.current.store.profiles.length > 0 && boot.current.current === null,
	);
	const [pendingDelete, setPendingDelete] = useState<Profile | null>(null);
	const [mode, setMode] = useState<Mode>(
		boot.current.current?.preferredDifficulty ?? adventure?.mode ?? "easy",
	);
	const [pendingWorld, setPendingWorld] = useState<WorldId | null>(null);
	const [giftPrompt, setGiftPrompt] = useState(false);
	const naming = useRef<HTMLDialogElement>(null);
	const askingGender = useRef<HTMLDialogElement>(null);
	const profilesDialog = useRef<HTMLDialogElement>(null);
	const confirmDelete = useRef<HTMLDialogElement>(null);
	const scoresDialog = useRef<HTMLDialogElement>(null);
	const replaceDialog = useRef<HTMLDialogElement>(null);
	const nameInput = useRef<HTMLInputElement>(null);
	const main = useRef<HTMLElement>(null);
	const readyName = cleanPlayerName(draftName);
	const characterId = gender ? characterForGender(gender) : "nila";
	const askingName = creating && !pendingName;
	const askingForGender = creating && Boolean(pendingName);
	const [boardMode, setBoardMode] = useState<Mode>(adventure?.mode ?? "easy");
	const [boardWorld, setBoardWorld] = useState<WorldId>(
		adventure?.world ?? "rainbow",
	);
	const ranked = topResults(results, topCount, boardMode, boardWorld);
	const recorded = useRef("");
	const storeRef = useRef(store);
	storeRef.current = store;
	const gardenRef = useRef(garden);
	useLayoutEffect(() => {
		gardenRef.current = garden;
	}, [garden]);
	const [earnedSeed, setEarnedSeed] = useState<SeedType | null>(null);
	const [gardenNotice, setGardenNotice] = useState("");
	const [gardenHappy, setGardenHappy] = useState(false);
	const [unlockToast, setUnlockToast] = useState("");
	useEffect(() => {
		if (!unlockToast) return;
		const timer = window.setTimeout(() => setUnlockToast(""), 4200);
		return () => window.clearTimeout(timer);
	}, [unlockToast]);

	function commitStore(next: ProfileStore, previousIds?: readonly string[]) {
		try {
			const merged = persistProfileStore(next, currentId, previousIds);
			setStore(merged);
			return merged;
		} catch {
			warn(true);
			setStore(next);
			return next;
		}
	}

	useLayoutEffect(() => {
		if (!currentId) return;
		setStore((previous) => {
			const profile = previous.profiles.find((entry) => entry.id === currentId);
			if (!profile) return previous;
			let adventure = save.adventure;
			if (adventure && !adventure.roundId) {
				adventure = ensureRoundId(
					adventure,
					legacyRoundId(currentId, adventure),
				);
			}
			const nextSave = { ...save, adventure };
			const baseGarden = gardenRef.current ?? profile.garden;
			const granted = grantCollectedStars(
				baseGarden,
				adventure?.roundId,
				adventure?.collectedStarIds ?? [],
				adventure?.world,
				adventure?.legacyMixed,
			);
			gardenRef.current = granted.garden;
			const next: ProfileStore = {
				schemaVersion: 2,
				profiles: previous.profiles.map((entry) =>
					entry.id === currentId
						? {
								...entry,
								save: nextSave,
								garden: granted.garden,
								gardenStars: granted.garden.stars,
							}
						: entry,
				),
			};
			try {
				const merged = persistProfileStore(
					next,
					currentId,
					previous.profiles.map((entry) => entry.id),
				);
				if (granted.awarded) setEarnedSeed(granted.awarded);
				if (granted.unlocks.length) {
					const names = granted.unlocks
						.map((id) =>
							id === "stepping-stones"
								? "stepping stones"
								: id === "birdhouse"
									? "a birdhouse"
									: "a butterfly",
						)
						.join(" and ");
					setUnlockToast(`You unlocked ${names}!`);
					const celebrated = markCelebrated(granted.garden, granted.unlocks);
					gardenRef.current = celebrated;
					const withUnlock: ProfileStore = {
						schemaVersion: 2,
						profiles: merged.profiles.map((entry) =>
							entry.id === currentId
								? {
										...entry,
										garden: celebrated,
										gardenStars: celebrated.stars,
									}
								: entry,
						),
					};
					try {
						return persistProfileStore(
							withUnlock,
							currentId,
							merged.profiles.map((entry) => entry.id),
						);
					} catch {
						warn(true);
						return withUnlock;
					}
				}
				return merged;
			} catch {
				warn(true);
				return next;
			}
		});
	}, [currentId, save]);

	useLayoutEffect(() => {
		if (askingName) {
			naming.current?.showModal();
			nameInput.current?.focus({ preventScroll: true });
			return;
		}
		naming.current?.close();
		if (askingForGender) {
			askingGender.current?.showModal();
			return;
		}
		askingGender.current?.close();
		if (picking) {
			profilesDialog.current?.showModal();
			if (pendingDelete) confirmDelete.current?.showModal();
			else confirmDelete.current?.close();
			return;
		}
		confirmDelete.current?.close();
		if (!playerName) return;
		document.title = `${possessive(playerName)} Star Collector · Rainbow Garden`;
		const focusTarget =
			screen === "challenge"
				? rewarded || missed
					? ".prize h2"
					: ".question h2"
				: "h1";
		main.current
			?.querySelector<HTMLElement>(focusTarget)
			?.focus({ preventScroll: true });
	}, [
		askingForGender,
		askingName,
		missed,
		pendingDelete,
		picking,
		playerName,
		rewarded,
		screen,
	]);

	useEffect(() => {
		if (
			!current ||
			screen !== "complete" ||
			!adventure ||
			adventure.resolvedStarIds.length !== stars.length ||
			adventure.startedAt === undefined
		)
			return;
		const finishedAt = adventure.finishedAt ?? Date.now();
		const key = `${current.id}:${adventure.startedAt}:${finishedAt}`;
		if (recorded.current === key) return;
		if (
			results.some(
				(result) =>
					result.profileId === current.id && result.finishedAt === finishedAt,
			)
		) {
			recorded.current = key;
			return;
		}
		recorded.current = key;
		const timeMs = Math.max(
			0,
			finishedAt - (adventure.startedAt ?? finishedAt),
		);
		const score = adventure.collectedStarIds.length;
		send({ type: "finish", finishedAt });
		setResults((previousResults) => {
			const nextResults = recordFinishedGame(
				storeRef.current,
				previousResults,
				current,
				score,
				timeMs,
				adventure.mode,
				finishedAt,
				adventure.world ?? "rainbow",
			).results;
			try {
				return persistResults(nextResults);
			} catch {
				warn(true);
			}
			return nextResults;
		});
		setStore((previousStore) => {
			const scored = recordFinishedGame(
				previousStore,
				[],
				current,
				score,
				timeMs,
				adventure.mode,
				finishedAt,
				adventure.world ?? "rainbow",
			).store;
			const nextStore: ProfileStore = {
				schemaVersion: 2,
				profiles: scored.profiles.map((profile) =>
					profile.id === current.id
						? {
								...profile,
								save: {
									...save,
									adventure: { ...adventure, finishedAt },
								},
							}
						: profile,
				),
			};
			try {
				return persistProfileStore(
					nextStore,
					current.id,
					previousStore.profiles.map((profile) => profile.id),
				);
			} catch {
				warn(true);
			}
			return nextStore;
		});
	}, [adventure, current, results, save, screen]);

	function selectProfile(profile: Profile) {
		writeCurrentProfileId(profile.id);
		setCurrentId(profile.id);
		setCreating(false);
		setPicking(false);
		setPendingName("");
		setDraftName("");
		send({ type: "load", save: profile.save });
		setMode(
			profile.preferredDifficulty ?? profile.save.adventure?.mode ?? "easy",
		);
		setPendingWorld(null);
		setGiftPrompt(false);
		profilesDialog.current?.close();
	}

	function keepName(event: FormEvent) {
		event.preventDefault();
		if (!readyName) return;
		setPendingName(readyName);
		naming.current?.close();
	}

	function keepGender(choice: Gender) {
		const legacy = store.profiles.length === 0 ? readLegacySave() : fresh;
		const profile = createProfile(pendingName, choice, {
			...legacy,
			characterId: characterForGender(choice),
		});
		const next: ProfileStore = {
			schemaVersion: 2,
			profiles: [...store.profiles, profile],
		};
		try {
			setStore(
				persistProfileStore(
					next,
					profile.id,
					store.profiles.map((entry) => entry.id),
				),
			);
		} catch {
			warn(true);
			setStore(next);
		}
		askingGender.current?.close();
		selectProfile(profile);
	}

	function openProfiles() {
		setPicking(true);
		profilesDialog.current?.showModal();
	}

	function beginCreate() {
		setPendingDelete(null);
		confirmDelete.current?.close();
		setPicking(false);
		profilesDialog.current?.close();
		setPendingName("");
		setDraftName("");
		setCreating(true);
	}

	function askDelete(profile: Profile) {
		setPendingDelete(profile);
		confirmDelete.current?.showModal();
	}

	function cancelDelete() {
		setPendingDelete(null);
		confirmDelete.current?.close();
	}

	function removeProfile() {
		if (!pendingDelete) return;
		const deletedId = pendingDelete.id;
		const next = deleteProfile(store, results, deletedId);
		try {
			setStore(
				persistProfileStore(
					next.store,
					deletedId === currentId ? "" : currentId,
					store.profiles.map((profile) => profile.id),
				),
			);
			persistResults(next.results, { deletedProfileIds: [deletedId] });
		} catch {
			warn(true);
			setStore(next.store);
		}
		setResults(next.results);
		setPendingDelete(null);
		confirmDelete.current?.close();
		if (deletedId !== currentId) return;
		const remaining = next.store.profiles[0];
		if (remaining) {
			selectProfile(remaining);
			return;
		}
		writeCurrentProfileId("");
		setCurrentId("");
		setPicking(false);
		setCreating(true);
		setPendingName("");
		setDraftName("");
		send({ type: "load", save: fresh });
		setMode("easy");
		setPendingWorld(null);
		setGiftPrompt(false);
		profilesDialog.current?.close();
	}

	// Keep browser/phone Back useful without leaving stale adventures in history.
	useEffect(() => {
		if (screen === "welcome") {
			if (history.state?.playing) history.back();
			return;
		}
		if (!history.state?.playing) history.pushState({ playing: true }, "");
		const back = () => {
			const decorate = document.querySelector<HTMLDialogElement>(
				"dialog.decorate-prompt[open]",
			);
			if (decorate) {
				decorate.close();
				history.pushState({ playing: true }, "");
				return;
			}
			send({ type: "back" });
		};
		window.addEventListener("popstate", back);
		return () => window.removeEventListener("popstate", back);
	}, [screen]);

	useEffect(() => {
		const refresh = (event: StorageEvent) => {
			if (event.key && event.key !== resultsKey && event.key !== profilesKey)
				return;
			try {
				if (!event.key || event.key === resultsKey) setResults(readResults());
				if (!event.key || event.key === profilesKey)
					setStore(readProfileStore());
			} catch {
				warn(true);
			}
		};
		window.addEventListener("storage", refresh);
		return () => window.removeEventListener("storage", refresh);
	}, []);

	function rememberShown(nextMode: Mode, questionIds: string[]) {
		if (!currentId) return;
		setStore((previous) => {
			const next: ProfileStore = {
				schemaVersion: 2,
				profiles: previous.profiles.map((profile) =>
					profile.id === currentId
						? {
								...profile,
								preferredDifficulty: nextMode,
								shown: {
									...profile.shown,
									[nextMode]: nextShownHistory(
										nextMode,
										profile.shown[nextMode],
										questionIds,
									),
								},
							}
						: profile,
				),
			};
			try {
				return persistProfileStore(
					next,
					currentId,
					previous.profiles.map((profile) => profile.id),
				);
			} catch {
				warn(true);
			}
			return next;
		});
	}
	function persistDifficulty(nextMode: Mode) {
		setMode(nextMode);
		if (!currentId) return;
		setStore((previous) => {
			const next: ProfileStore = {
				schemaVersion: 2,
				profiles: previous.profiles.map((profile) =>
					profile.id === currentId
						? { ...profile, preferredDifficulty: nextMode }
						: profile,
				),
			};
			try {
				return persistProfileStore(
					next,
					currentId,
					previous.profiles.map((profile) => profile.id),
				);
			} catch {
				warn(true);
			}
			return next;
		});
	}
	function start(startMode: Mode = mode, world: WorldId = "rainbow") {
		replaceDialog.current?.close();
		setPendingWorld(null);
		setMode(startMode);
		const history = current?.shown[startMode];
		const nextAdventure = createAdventure(
			adventure,
			startMode,
			history ?? [],
			world,
		);
		send({ type: "start", adventure: nextAdventure });
		rememberShown(
			startMode,
			nextAdventure.assignments.map((assignment) => assignment.questionId),
		);
	}
	function chooseWorld(world: WorldId) {
		if (adventure && done < stars.length) {
			setPendingWorld(world);
			replaceDialog.current?.showModal();
			return;
		}
		start(mode, world);
	}
	function playFromGarden() {
		if (adventure && done < stars.length) {
			send({ type: "resume" });
			return;
		}
		send({ type: "choose" });
	}

	function updateGarden(
		mutator: (garden: GardenState) => GardenState | null,
		notice: string,
		happy = false,
	) {
		if (!current) return;
		const nextGarden = mutator(current.garden);
		if (!nextGarden) {
			setGardenNotice(
				"That did not work. Choose a seed, then tap an empty plot.",
			);
			return;
		}
		const next: ProfileStore = {
			schemaVersion: 2,
			profiles: store.profiles.map((profile) =>
				profile.id === current.id
					? {
							...profile,
							garden: nextGarden,
							gardenStars: nextGarden.stars,
						}
					: profile,
			),
		};
		gardenRef.current = nextGarden;
		commitStore(
			next,
			store.profiles.map((profile) => profile.id),
		);
		setGardenNotice(notice);
		setGardenHappy(happy);
	}

	const onTimeout = useCallback(() => {
		send({ type: "timeout", star });
	}, [star]);

	const home = (
		<button
			type="button"
			className="round"
			aria-label="Home"
			onClick={() => send({ type: "home" })}
		>
			<Icon name="home" />
		</button>
	);
	const back = (
		<button
			type="button"
			className="secondary back"
			aria-label="Back"
			onClick={() => send({ type: "back" })}
		>
			<Icon name="back" />
			<span>Back</span>
		</button>
	);
	const gardenLink = (
		<button
			type="button"
			className="secondary garden-link"
			onClick={() => send({ type: "flowers" })}
		>
			<Art name="sprout" /> My garden
		</button>
	);
	useEffect(() => {
		if (screen !== "flowers" || !currentId) return;
		const profile = storeRef.current.profiles.find(
			(entry) => entry.id === currentId,
		);
		if (!profile) return;
		const gifted = grantStarterGift(profile.garden);
		if (!gifted.granted && gifted.garden === profile.garden) return;
		gardenRef.current = gifted.garden;
		const next: ProfileStore = {
			schemaVersion: 2,
			profiles: storeRef.current.profiles.map((entry) =>
				entry.id === currentId
					? {
							...entry,
							garden: gifted.garden,
							gardenStars: gifted.garden.stars,
						}
					: entry,
			),
		};
		try {
			const merged = persistProfileStore(
				next,
				currentId,
				storeRef.current.profiles.map((entry) => entry.id),
			);
			setStore(merged);
		} catch {
			warn(true);
			setStore(next);
		}
		if (gifted.granted) {
			setGiftPrompt(true);
			setGardenNotice("Your first seed is a gift! Tap a spot to plant.");
		}
	}, [screen, currentId]);
	const menu = (
		<div className="menu">
			<button type="button" className="secondary" onClick={openProfiles}>
				Profiles
			</button>
			<button
				type="button"
				className="secondary"
				onClick={() => {
					setBoardMode(adventure?.mode ?? mode);
					setBoardWorld(adventure?.world ?? "rainbow");
					scoresDialog.current?.showModal();
				}}
			>
				Top 5
			</button>
		</div>
	);
	const worldName = worldLabels[adventure?.world ?? "rainbow"].name;
	const title =
		screen === "garden"
			? worldName
			: screen === "flowers"
				? "My Garden"
				: worldName;
	const end = screen === "complete";
	const success = end || Boolean(rewarded);
	const unfinished = Boolean(adventure && done < stars.length);
	const finishedRound = Boolean(adventure && done === stars.length);

	return (
		<>
			<main
				className={`scene ${screen}${success ? " success" : ""}${adventure?.world ? ` world-${adventure.world}` : ""}`}
				ref={main}
			>
				{screen !== "flowers" && screen !== "chooser" && (
					<Explorer
						character={characterId}
						pose={success ? "jump" : screen === "challenge" ? "think" : "wave"}
						playerName={playerName}
					/>
				)}
				{screen === "chooser" && current ? (
					<LearningWorlds
						character={characterId}
						playerName={playerName}
						sound={sound}
						mode={mode}
						gardenStars={garden?.stars ?? 0}
						continueWorld={unfinished ? (adventure?.world ?? "rainbow") : null}
						continueMode={unfinished ? (adventure?.mode ?? mode) : null}
						onHome={() => send({ type: "home" })}
						onGarden={() => send({ type: "flowers" })}
						onMode={persistDifficulty}
						onWorld={chooseWorld}
						onContinue={() => send({ type: "resume" })}
					/>
				) : screen === "flowers" && current && garden ? (
					<MyGarden
						garden={garden}
						character={characterId}
						playerName={playerName}
						sound={sound}
						notice={gardenNotice}
						happy={gardenHappy}
						giftPrompt={giftPrompt}
						onHome={() => send({ type: "home" })}
						onPlay={playFromGarden}
						onDismissGift={() => setGiftPrompt(false)}
						onSelectPatch={(patchId) =>
							updateGarden(
								(state) => selectPatch(state, patchId),
								"Here is another garden patch.",
							)
						}
						onAddPatch={() =>
							updateGarden(
								(state) => addPatch(state),
								"A new garden patch is ready!",
								true,
							)
						}
						onPlant={(plotId, species) => {
							if (!species) {
								setGardenNotice("Choose a seed.");
								return;
							}
							updateGarden(
								(state) =>
									plantSeed(state, state.activePatchId, plotId, species),
								`Great! You planted a ${seedLabels[species]}.`,
								true,
							);
						}}
						onWater={(plotId) => {
							const patch = garden.patches.find(
								(entry) => entry.id === garden.activePatchId,
							);
							const plot = patch?.plots.find((entry) => entry.id === plotId);
							const name =
								plot && plot.stage !== "empty"
									? seedLabels[plot.species]
									: "flower";
							updateGarden(
								(state) => waterPlot(state, state.activePatchId, plotId),
								`Your ${name} bloomed!`,
								true,
							);
						}}
						onBloomTap={(species) =>
							setGardenNotice(`This is a ${seedLabels[species]}.`)
						}
						onToggleDecoration={(id: DecorationId) =>
							updateGarden(
								(state) => toggleDecoration(state, state.activePatchId, id),
								"Garden decorations updated.",
							)
						}
						onNeedSeed={() =>
							setGardenNotice("You have no seeds yet. Play to earn one!")
						}
					/>
				) : screen === "welcome" || end ? (
					<>
						{end && (
							<>
								<Sparkles />
								<FlowerBed collected={collected} />
							</>
						)}
						<div className="intro">
							<h1 className="title-card" tabIndex={-1}>
								{end ? (
									<>
										Great job,
										<span>{playerName}!</span>
									</>
								) : playerName ? (
									<>
										<span>{possessive(playerName)}</span>
										Star Collector
									</>
								) : (
									"Star Collector"
								)}
							</h1>
							{end && (
								<div className="five">
									{stars.map((s) => (
										<Art
											key={s}
											name="star"
											alt={collected.includes(s) ? "Gold star" : "Missed star"}
											className={collected.includes(s) ? "" : "missed-star"}
										/>
									))}
								</div>
							)}
							<div className="actions">
								{end ? (
									<div className="menu next-level">
										<button
											type="button"
											className="primary"
											onClick={() =>
												start(
													adventure?.mode ?? mode,
													adventure?.world ?? "rainbow",
												)
											}
										>
											Play again
										</button>
										<button
											type="button"
											className="secondary"
											onClick={() => send({ type: "choose" })}
										>
											Choose Another Adventure
										</button>
									</div>
								) : unfinished ? (
									<>
										<button
											type="button"
											className="primary"
											onClick={() => send({ type: "resume" })}
										>
											<Icon name="play" /> Continue {worldName} ·{" "}
											{modeLabels[adventure?.mode ?? mode].title}
										</button>
										<button
											type="button"
											className="secondary"
											onClick={() => send({ type: "choose" })}
										>
											Choose Your Adventure
										</button>
									</>
								) : finishedRound ? (
									<>
										<button
											type="button"
											className="primary"
											onClick={() =>
												start(
													adventure?.mode ?? mode,
													adventure?.world ?? "rainbow",
												)
											}
										>
											Play again
										</button>
										<button
											type="button"
											className="secondary"
											onClick={() => send({ type: "choose" })}
										>
											Choose Your Adventure
										</button>
									</>
								) : (
									<button
										type="button"
										className="primary"
										onClick={() => send({ type: "choose" })}
									>
										<Icon name="play" /> Choose Your Adventure
									</button>
								)}
								{end && gardenLink}
								{menu}
							</div>
						</div>
						{end && home}
						{!end && gardenLink}
						{sound}
					</>
				) : (
					<>
						<header>
							<div className="tools">
								{screen === "flowers" ? back : home}
								{sound}
							</div>
							<h1 className="sign" tabIndex={-1}>
								{title}
							</h1>
							<div className="badge">
								<Art name="star" />
								{screen === "challenge"
									? `${modeLabels[adventure?.mode ?? mode].title} · Star ${star} of ${stars.length}`
									: `${modeLabels[adventure?.mode ?? mode].title} · ${count} / ${stars.length} stars`}
							</div>
						</header>
						{screen === "garden" && (
							<>
								<Trail
									collected={collected}
									resolved={resolved}
									open={(star) => send({ type: "open", star })}
								/>
								{gardenLink}
							</>
						)}
						{screen === "challenge" && adventure && (
							<>
								<Challenge
									key={star}
									adventure={adventure}
									star={star}
									wrong={wrong}
									rewarded={rewarded}
									missed={missed}
									earnedSeed={earnedSeed}
									answer={(option) => send({ type: "answer", star, option })}
									timeout={onTimeout}
									advance={() => send({ type: "continue" })}
								/>
								{!rewarded && !missed && back}
							</>
						)}
					</>
				)}
			</main>
			<dialog
				ref={naming}
				className="name-prompt"
				aria-labelledby="ask-name"
				onCancel={(event) => event.preventDefault()}
			>
				<h2 id="ask-name">What is your name?</h2>
				<form onSubmit={keepName}>
					<label htmlFor="player-name">Your name</label>
					<input
						ref={nameInput}
						id="player-name"
						name="player-name"
						autoComplete="nickname"
						maxLength={maxPlayerName}
						value={draftName}
						onChange={(event) => setDraftName(event.target.value)}
					/>
					<button className="primary" type="submit" disabled={!readyName}>
						Let&apos;s play
					</button>
				</form>
			</dialog>
			<dialog
				ref={askingGender}
				className="name-prompt gender-prompt"
				aria-labelledby="ask-gender"
				onCancel={(event) => event.preventDefault()}
			>
				<h2 id="ask-gender">Are you a girl or a boy?</h2>
				<div className="options">
					<button type="button" onClick={() => keepGender("girl")}>
						<Art name="nila-wave" alt="" />
						Girl
					</button>
					<button type="button" onClick={() => keepGender("boy")}>
						<Art name="rio-wave" alt="" />
						Boy
					</button>
				</div>
			</dialog>
			<dialog
				ref={profilesDialog}
				className="profiles-prompt"
				aria-labelledby="ask-profile"
				onCancel={(event) => {
					if (!current) event.preventDefault();
					else setPicking(false);
				}}
			>
				<h2 id="ask-profile">Who is playing?</h2>
				<div className="profile-list">
					{store.profiles.map((profile) => (
						<div className="profile-row" key={profile.id}>
							<button
								type="button"
								className="pick-profile"
								aria-pressed={profile.id === currentId}
								onClick={() => selectProfile(profile)}
							>
								<Art
									name={`${characterForGender(profile.gender)}-wave`}
									alt=""
								/>
								<span>
									<b>{profile.name}</b>
									<small>
										{profile.gender === "boy" ? "Boy" : "Girl"}
										{profile.bestScore !== null
											? ` · Best ${profile.bestScore} stars`
											: ""}
									</small>
								</span>
							</button>
							<button
								type="button"
								className="round delete-profile"
								aria-label={`Delete ${profile.name}`}
								title={`Delete ${profile.name}`}
								onClick={() => askDelete(profile)}
							>
								<Icon name="trash" />
							</button>
						</div>
					))}
				</div>
				<div className="options">
					{current && (
						<button
							type="button"
							className="secondary"
							onClick={() => {
								setPicking(false);
								profilesDialog.current?.close();
							}}
						>
							Close
						</button>
					)}
					<button type="button" className="primary" onClick={beginCreate}>
						New profile
					</button>
				</div>
			</dialog>
			<dialog
				ref={confirmDelete}
				className="delete-prompt"
				aria-labelledby="ask-delete"
				aria-describedby="confirm-delete"
				onCancel={(event) => {
					event.preventDefault();
					cancelDelete();
				}}
			>
				<h2 id="ask-delete">Delete {pendingDelete?.name ?? "this profile"}?</h2>
				<p id="confirm-delete">
					This removes {pendingDelete?.name ?? "this profile"} and their saved
					progress.
				</p>
				<div className="options">
					<button type="button" className="secondary" onClick={cancelDelete}>
						Cancel
					</button>
					<button type="button" className="primary" onClick={removeProfile}>
						Delete
					</button>
				</div>
			</dialog>
			<dialog
				ref={scoresDialog}
				className="scores-prompt"
				aria-labelledby="top-five"
			>
				<div className="scores-head">
					<Art name="star" alt="" />
					<h2 id="top-five">Top 5</h2>
					<Art name="star" alt="" />
				</div>
				<fieldset className="modes board-modes">
					<legend className="sr-only">Leaderboard difficulty</legend>
					{modes.map((id) => (
						<button
							key={id}
							type="button"
							aria-pressed={boardMode === id}
							aria-label={`${modeLabels[id].title} Top 5`}
							onClick={() => setBoardMode(id)}
						>
							<b>{modeLabels[id].title}</b>
						</button>
					))}
				</fieldset>
				<fieldset className="modes board-worlds">
					<legend className="sr-only">Leaderboard world</legend>
					{worldIds.map((id) => (
						<button
							key={id}
							type="button"
							aria-pressed={boardWorld === id}
							aria-label={`${worldLabels[id].name} Top 5`}
							onClick={() => setBoardWorld(id)}
						>
							<b>{worldLabels[id].name}</b>
						</button>
					))}
				</fieldset>
				{ranked.length === 0 ? (
					<p>
						Complete {modeLabels[boardMode].title === "Easy" ? "an" : "a"}{" "}
						{modeLabels[boardMode].title} {worldLabels[boardWorld].name} to
						record a score.
					</p>
				) : (
					<ol className="scoreboard">
						{ranked.map((result, index) => (
							<li key={result.id} className={`place place-${index + 1}`}>
								<span className="rank">{index + 1}</span>
								<div className="score-main">
									<b>{result.name}</b>
								</div>
								<span className="score-stars">
									{stars.map((star) => (
										<Art
											key={star}
											name="star"
											alt=""
											className={star <= result.score ? "" : "missed-star"}
										/>
									))}
									<small>{result.score} stars</small>
								</span>
								<span className="score-time">{formatTime(result.timeMs)}</span>
								<span className="score-mode">
									{modeLabels[result.mode].title} ·{" "}
									{worldLabels[result.world].name}
								</span>
							</li>
						))}
					</ol>
				)}
				<button
					type="button"
					className="primary"
					onClick={() => scoresDialog.current?.close()}
				>
					Close
				</button>
			</dialog>
			<dialog
				ref={replaceDialog}
				aria-labelledby="replace-round"
				aria-describedby="replace-copy"
			>
				<div className="dialog-title">
					<h2 id="replace-round">Start a new adventure?</h2>
					{sound}
				</div>
				<p id="replace-copy">
					Your current {worldName} round will be replaced. Stars and seeds you
					already earned stay in your garden.
				</p>
				<div className="options">
					<button
						type="button"
						className="secondary"
						onClick={() => {
							setPendingWorld(null);
							replaceDialog.current?.close();
						}}
					>
						Cancel
					</button>
					<button
						type="button"
						className="primary"
						onClick={() => start(mode, pendingWorld ?? "rainbow")}
					>
						Start new
					</button>
				</div>
			</dialog>
			{unlockToast && (
				<aside className="unlock-toast" role="status">
					{unlockToast}
					<button
						type="button"
						className="secondary"
						onClick={() => setUnlockToast("")}
					>
						OK
					</button>
				</aside>
			)}
			{unsaved && (
				<aside role="status">
					{screen === "flowers"
						? "Your garden is still here, but changes may not be saved on this device."
						: "Progress may not be saved on this device."}
				</aside>
			)}
		</>
	);
}

const root = document.getElementById("root");
if (root) createRoot(root).render(<App />);
