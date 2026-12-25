import {
	type FormEvent,
	useEffect,
	useLayoutEffect,
	useReducer,
	useRef,
	useState,
} from "react";
import { createRoot } from "react-dom/client";
import { Challenge } from "./Challenge";
import {
	characters,
	createAdventure,
	fresh,
	reduce,
	restore,
	stars,
	storageKey,
} from "./game";
import { Art, Explorer, FlowerBed, Icon, Plant, Sparkles } from "./Pictures";
import {
	cleanPlayerName,
	maxPlayerName,
	possessive,
	readPlayerName,
	writePlayerName,
} from "./player";
import { useSound } from "./SoundControl";
import "@fontsource/fredoka/latin-700.css";
import "./style.css";

function load() {
	try {
		return restore(localStorage.getItem(storageKey));
	} catch {
		return fresh;
	}
}

function Trail({
	count,
	open,
}: {
	count: number;
	open: (star: number) => void;
}) {
	return (
		<div className="trail">
			{stars.map((star) => {
				const done = star <= count;
				const ready = star === count + 1;
				const status = ready ? "Ready" : done ? "Collected" : "Locked";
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
						{done && (
							<>
								<Plant star={star} />
								<Icon name="check" />
							</>
						)}
						{!ready && !done && <Icon name="lock" />}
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
	const { save, screen, rewarded, wrong } = state;
	const sound = useSound(state);
	const { adventure, characterId } = save;
	const count = adventure?.collectedStarIds.length ?? 0;
	const star = rewarded ?? count + 1;
	const [unsaved, warn] = useState(false);
	const [playerName, setPlayerName] = useState(readPlayerName);
	const [draftName, setDraftName] = useState("");
	const picker = useRef<HTMLDialogElement>(null);
	const replay = useRef<HTMLDialogElement>(null);
	const naming = useRef<HTMLDialogElement>(null);
	const nameInput = useRef<HTMLInputElement>(null);
	const main = useRef<HTMLElement>(null);
	const readyName = cleanPlayerName(draftName);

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
		document.title = `${possessive(playerName)} Star Collector · Rainbow Garden`;
		const focusTarget =
			screen === "challenge" ? (rewarded ? ".prize h2" : ".question h2") : "h1";
		main.current
			?.querySelector<HTMLElement>(focusTarget)
			?.focus({ preventScroll: true });
	}, [playerName, rewarded, screen]);

	function keepName(event: FormEvent) {
		event.preventDefault();
		if (!readyName) return;
		writePlayerName(readyName);
		setPlayerName(readyName);
		naming.current?.close();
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
		send({ type: "start", adventure: createAdventure(adventure) });
	}
	function play() {
		if (!adventure) start();
		else if (count === 5) replay.current?.showModal();
		else send({ type: "resume" });
	}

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
								<FlowerBed count={count} />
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
										<Art key={s} name="star" alt="Gold star" />
									))}
								</div>
							)}
							<div className="actions">
								<button type="button" className="primary" onClick={play}>
									<Icon name="play" />{" "}
									{!adventure
										? "Play"
										: count === 5
											? "Play again"
											: "Continue"}
								</button>
								{!end && (
									<button
										type="button"
										className="secondary"
										onClick={() => picker.current?.showModal()}
									>
										<Icon name="user" /> Choose character
									</button>
								)}
								{end && garden}
							</div>
						</div>
						{end && home}
						{!end && count === 5 && garden}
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
									count={count}
									open={(star) => send({ type: "open", star })}
								/>
								{garden}
							</>
						)}
						{screen === "challenge" && adventure && (
							<>
								<Challenge
									adventure={adventure}
									star={star}
									wrong={wrong}
									rewarded={rewarded}
									answer={(option) => send({ type: "answer", star, option })}
									advance={() => send({ type: "continue" })}
								/>
								{!rewarded && back}
							</>
						)}
						{screen === "flowers" && <FlowerBed count={count} />}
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
			<dialog ref={picker} aria-labelledby="choose">
				<div className="dialog-title">
					<h2 id="choose">Choose character</h2>
					{sound}
				</div>
				<div className="options">
					{characters.map((id) => (
						<button
							key={id}
							type="button"
							aria-pressed={characterId === id}
							onClick={() => send({ type: "select", character: id })}
						>
							<Art name={`${id}-wave`} />
							{characterId === id && <Icon name="check" />}
							{id === "nila" ? "Sunny explorer" : "Safari explorer"}
						</button>
					))}
				</div>
				<button
					className="primary"
					type="button"
					onClick={() => picker.current?.close()}
				>
					Done
				</button>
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
