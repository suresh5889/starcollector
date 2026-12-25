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
	fresh,
	nextShownIds,
	reduce,
	retuneAdventure,
	stars,
} from "./game";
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
	type Result,
	readCurrentProfileId,
	readLegacySave,
	readProfileStore,
	readResults,
	recordFinishedGame,
	topCount,
	topResults,
	writeCurrentProfileId,
	writeProfileStore,
	writeResults,
} from "./profiles";
import { type Mode, modes } from "./questions";
import { useSound } from "./SoundControl";
import "@fontsource/fredoka/latin-700.css";
import "./style.css";

const modeLabels: Record<Mode, { title: string; ages: string }> = {
	easy: { title: "Easy", ages: "Ages 3–5" },
	medium: { title: "Medium", ages: "Ages 5–8" },
	hard: { title: "Hard", ages: "Ages 9+" },
};

function nextMode(mode: Mode): Mode | null {
	if (mode === "easy") return "medium";
	if (mode === "medium") return "hard";
	return null;
}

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
	const gardenStars = Math.max(current?.gardenStars ?? 0, count);
	const gardenCollected = stars.filter((star) => star <= gardenStars);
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
	const [mode, setMode] = useState<Mode>(adventure?.mode ?? "easy");
	const replay = useRef<HTMLDialogElement>(null);
	const naming = useRef<HTMLDialogElement>(null);
	const askingGender = useRef<HTMLDialogElement>(null);
	const profilesDialog = useRef<HTMLDialogElement>(null);
	const confirmDelete = useRef<HTMLDialogElement>(null);
	const scoresDialog = useRef<HTMLDialogElement>(null);
	const nameInput = useRef<HTMLInputElement>(null);
	const main = useRef<HTMLElement>(null);
	const readyName = cleanPlayerName(draftName);
	const characterId = gender ? characterForGender(gender) : "nila";
	const askingName = creating && !pendingName;
	const askingForGender = creating && Boolean(pendingName);
	const [boardMode, setBoardMode] = useState<Mode>(adventure?.mode ?? "easy");
	const ranked = topResults(results, topCount, boardMode);
	const recorded = useRef("");
	const storeRef = useRef(store);
	storeRef.current = store;

	useLayoutEffect(() => {
		if (!currentId) return;
		setStore((previous) => {
			const next: ProfileStore = {
				schemaVersion: 1,
				profiles: previous.profiles.map((profile) =>
					profile.id === currentId
						? {
								...profile,
								save,
								gardenStars: Math.max(
									profile.gardenStars,
									save.adventure?.collectedStarIds.length ?? 0,
								),
							}
						: profile,
				),
			};
			try {
				writeProfileStore(next);
			} catch {
				warn(true);
			}
			return next;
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
			).results;
			try {
				writeResults(nextResults);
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
			).store;
			const nextStore: ProfileStore = {
				schemaVersion: 1,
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
				writeProfileStore(nextStore);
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
		setMode(profile.save.adventure?.mode ?? "easy");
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
			schemaVersion: 1,
			profiles: [...store.profiles, profile],
		};
		try {
			writeProfileStore(next);
		} catch {
			warn(true);
		}
		setStore(next);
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
			writeProfileStore(next.store);
			writeResults(next.results);
		} catch {
			warn(true);
		}
		setStore(next.store);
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
		profilesDialog.current?.close();
	}

	// Keep browser/phone Back useful without leaving stale adventures in history.
	useEffect(() => {
		if (screen === "welcome") {
			if (history.state?.playing) history.back();
			return;
		}
		if (!history.state?.playing) history.pushState({ playing: true }, "");
		const back = () => send({ type: "back" });
		window.addEventListener("popstate", back);
		return () => window.removeEventListener("popstate", back);
	}, [screen]);

	function rememberShown(nextMode: Mode, questionIds: string[]) {
		if (!currentId) return;
		setStore((previous) => {
			const next: ProfileStore = {
				schemaVersion: 1,
				profiles: previous.profiles.map((profile) =>
					profile.id === currentId
						? {
								...profile,
								shown: {
									...profile.shown,
									[nextMode]: nextShownIds(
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
				writeProfileStore(next);
			} catch {
				warn(true);
			}
			return next;
		});
	}
	function start(startMode: Mode = mode) {
		replay.current?.close();
		setMode(startMode);
		const shownIds = current?.shown[startMode] ?? [];
		const nextAdventure = createAdventure(adventure, startMode, shownIds);
		send({ type: "start", adventure: nextAdventure });
		rememberShown(
			startMode,
			nextAdventure.assignments.map((assignment) => assignment.questionId),
		);
	}
	function play() {
		if (!adventure || done === 5) replay.current?.showModal();
		else {
			if (mode !== adventure.mode) {
				const nextAdventure = retuneAdventure(
					adventure,
					mode,
					current?.shown[mode] ?? [],
				);
				send({ type: "retune", adventure: nextAdventure });
				rememberShown(
					mode,
					nextAdventure.assignments.map((assignment) => assignment.questionId),
				);
			}
			send({ type: "resume" });
		}
	}
	function playNextLevel() {
		const upcoming = nextMode(adventure?.mode ?? mode);
		if (upcoming) start(upcoming);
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
	const garden = (
		<button
			type="button"
			className="secondary garden-link"
			onClick={() => send({ type: "flowers" })}
		>
			<Art name="sprout" /> My garden
		</button>
	);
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
					scoresDialog.current?.showModal();
				}}
			>
				Top 5
			</button>
		</div>
	);
	const title =
		screen === "garden"
			? "Rainbow Garden"
			: screen === "flowers"
				? "My Garden"
				: "Star Challenge";
	const end = screen === "complete";
	const success =
		end || Boolean(rewarded) || (screen === "flowers" && gardenStars === 5);
	const firstStart = !adventure;
	const upcoming = nextMode(adventure?.mode ?? mode);
	const startTitle = firstStart ? "Ready to play?" : "Play again?";
	const startConfirm = firstStart ? "Play" : "Play again";

	return (
		<>
			<main
				className={`scene ${screen}${success ? " success" : ""}`}
				ref={main}
			>
				<Explorer
					character={characterId}
					pose={success ? "jump" : screen === "challenge" ? "think" : "wave"}
					playerName={playerName}
				/>
				{screen === "welcome" || end ? (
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
								{!end && (
									<fieldset className="modes">
										<legend className="sr-only">Game mode</legend>
										{modes.map((id) => (
											<button
												key={id}
												type="button"
												aria-pressed={mode === id}
												aria-label={`${modeLabels[id].title}, ${modeLabels[id].ages}`}
												onClick={() => setMode(id)}
											>
												<b>{modeLabels[id].title}</b>
												<small>{modeLabels[id].ages}</small>
											</button>
										))}
									</fieldset>
								)}
								{end && upcoming ? (
									<div className="menu next-level">
										<button
											type="button"
											className="primary"
											onClick={playNextLevel}
										>
											Play {modeLabels[upcoming].title}
										</button>
										<button type="button" className="secondary" onClick={play}>
											Play again
										</button>
									</div>
								) : (
									<button type="button" className="primary" onClick={play}>
										<Icon name="play" />{" "}
										{!adventure
											? "Play"
											: done === 5
												? "Play again"
												: "Continue"}
									</button>
								)}
								{end && garden}
								{menu}
							</div>
						</div>
						{end && home}
						{!end && (done === 5 || gardenStars > 0) && garden}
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
									? `Star ${star} of 5`
									: screen === "flowers"
										? `${gardenStars} / 5 stars`
										: `${count} / 5 stars`}
							</div>
						</header>
						{screen === "garden" && (
							<>
								<Trail
									collected={collected}
									resolved={resolved}
									open={(star) => send({ type: "open", star })}
								/>
								{garden}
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
									answer={(option) => send({ type: "answer", star, option })}
									timeout={onTimeout}
									advance={() => send({ type: "continue" })}
								/>
								{!rewarded && !missed && back}
							</>
						)}
						{screen === "flowers" && (
							<FlowerBed collected={gardenCollected} lush />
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
				{ranked.length === 0 ? (
					<p>Finish a {modeLabels[boardMode].title} game to record a score.</p>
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
									{modeLabels[result.mode].title}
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
			<dialog ref={replay} aria-labelledby="again" aria-describedby="confirm">
				<div className="dialog-title">
					<h2 id="again">{startTitle}</h2>
					{sound}
				</div>
				<p id="confirm">
					{firstStart
						? `Start a ${modeLabels[mode].title} adventure with five stars to find?`
						: "Start a new adventure with five new stars to find? Your garden will keep the flowers you earned."}
				</p>
				<div className="options">
					<button
						type="button"
						className="secondary"
						onClick={() => replay.current?.close()}
					>
						Cancel
					</button>
					<button type="button" className="primary" onClick={() => start()}>
						{startConfirm}
					</button>
				</div>
			</dialog>
			{unsaved && (
				<aside role="status">Progress may not be saved on this device.</aside>
			)}
		</>
	);
}

const root = document.getElementById("root");
if (root) createRoot(root).render(<App />);
