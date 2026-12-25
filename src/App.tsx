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
	reduce,
	restore,
	stars,
	storageKey,
} from "./game";
import { Art, Explorer, FlowerBed, Icon, Plant, Sparkles } from "./Pictures";
import {
	characterForGender,
	cleanPlayerName,
	type Gender,
	maxPlayerName,
	possessive,
	readPlayerGender,
	readPlayerName,
	writePlayerGender,
	writePlayerName,
} from "./player";
import { type Mode, modes } from "./questions";
import { useSound } from "./SoundControl";
import "@fontsource/fredoka/latin-700.css";
import "./style.css";

const modeLabels: Record<Mode, { title: string; ages: string }> = {
	easy: { title: "Easy", ages: "Ages 3–5" },
	medium: { title: "Medium", ages: "Ages 5–8" },
	hard: { title: "Hard", ages: "Ages 9+" },
};

function load() {
	try {
		return restore(localStorage.getItem(storageKey));
	} catch {
		return fresh;
	}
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

function App() {
	const [state, send] = useReducer(reduce, undefined, () => ({
		screen: "welcome" as const,
		save: load(),
	}));
	const { save, screen, rewarded, missed, wrong } = state;
	const sound = useSound(state);
	const { adventure } = save;
	const collected = adventure?.collectedStarIds ?? [];
	const resolved = adventure?.resolvedStarIds ?? [];
	const count = collected.length;
	const done = resolved.length;
	const star = rewarded ?? missed ?? done + 1;
	const [unsaved, warn] = useState(false);
	const [playerName, setPlayerName] = useState(readPlayerName);
	const [gender, setGender] = useState<Gender | "">(readPlayerGender);
	const [draftName, setDraftName] = useState("");
	const [mode, setMode] = useState<Mode>(adventure?.mode ?? "easy");
	const replay = useRef<HTMLDialogElement>(null);
	const naming = useRef<HTMLDialogElement>(null);
	const askingGender = useRef<HTMLDialogElement>(null);
	const nameInput = useRef<HTMLInputElement>(null);
	const main = useRef<HTMLElement>(null);
	const readyName = cleanPlayerName(draftName);
	const characterId = gender ? characterForGender(gender) : "nila";

	useLayoutEffect(() => {
		try {
			localStorage.setItem(storageKey, JSON.stringify(save));
		} catch {
			warn(true);
		}
	}, [save]);

	useLayoutEffect(() => {
		if (!playerName) {
			naming.current?.showModal();
			nameInput.current?.focus({ preventScroll: true });
			return;
		}
		if (!gender) {
			askingGender.current?.showModal();
			return;
		}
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
	}, [gender, missed, playerName, rewarded, screen]);

	function keepName(event: FormEvent) {
		event.preventDefault();
		if (!readyName) return;
		writePlayerName(readyName);
		setPlayerName(readyName);
		naming.current?.close();
	}

	function keepGender(choice: Gender) {
		writePlayerGender(choice);
		setGender(choice);
		askingGender.current?.close();
		send({ type: "select", character: characterForGender(choice) });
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

	function start() {
		replay.current?.close();
		send({ type: "start", adventure: createAdventure(adventure, mode) });
	}
	function play() {
		if (!adventure) start();
		else if (done === 5) replay.current?.showModal();
		else send({ type: "resume" });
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
	const title =
		screen === "garden"
			? "Rainbow Garden"
			: screen === "flowers"
				? "My Garden"
				: "Star Challenge";
	const end = screen === "complete";
	const success =
		end || Boolean(rewarded) || (screen === "flowers" && count === 5);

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
								<button type="button" className="primary" onClick={play}>
									<Icon name="play" />{" "}
									{!adventure ? "Play" : done === 5 ? "Play again" : "Continue"}
								</button>
								{end && garden}
							</div>
						</div>
						{end && home}
						{!end && done === 5 && garden}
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
						{screen === "flowers" && <FlowerBed collected={collected} />}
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
			<dialog ref={replay} aria-labelledby="again" aria-describedby="confirm">
				<div className="dialog-title">
					<h2 id="again">Play again?</h2>
					{sound}
				</div>
				<p id="confirm">
					Start a new adventure with five new stars to find? Your garden will
					start with five buds.
				</p>
				<div className="options">
					<button
						type="button"
						className="secondary"
						onClick={() => replay.current?.close()}
					>
						Cancel
					</button>
					<button type="button" className="primary" onClick={start}>
						Play again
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
