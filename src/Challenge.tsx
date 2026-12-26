import { useEffect, useRef, useState } from "react";
import { BloomArt, SeedFlower } from "./GardenArt";
import { type Adventure, remainingQuestionMs } from "./game";
import { type SeedType, seedLabels } from "./garden";
import {
	Art,
	ColourSwatch,
	Icon,
	isColourName,
	Picture,
	Sparkles,
} from "./Pictures";
import { bank, type Question, timedMode } from "./questions";
import {
	readReadAloud,
	speakLines,
	stopSpeaking,
	writeReadAloud,
} from "./speech";

function Stimulus({ q }: { q: Question }) {
	const [marked, setMarked] = useState<number[]>([]);
	if (!q.items) return null;
	return (
		<div className="stimulus">
			{q.items.map((item, i) => {
				const key = `${item}-${i + 1}`;
				if (q.category !== "counting" || item === "+")
					return (
						<span key={key} role="img" aria-label={item}>
							<Picture label={item} />
						</span>
					);
				const place = marked.indexOf(i);
				return (
					<button
						key={key}
						type="button"
						aria-label={`Count ${item}`}
						aria-pressed={place >= 0}
						onClick={() =>
							setMarked(
								place >= 0 ? marked.filter((x) => x !== i) : [...marked, i],
							)
						}
					>
						<Picture label={item} />
						{place >= 0 && <small>{place + 1}</small>}
					</button>
				);
			})}
		</div>
	);
}

type Props = {
	adventure: Adventure;
	star: number;
	wrong?: string;
	rewarded?: number;
	missed?: number;
	earnedSeed?: SeedType | null;
	answer: (value: string) => void;
	timeout: () => void;
	advance: () => void;
};
export function Challenge({
	adventure,
	star,
	wrong,
	rewarded,
	missed,
	earnedSeed,
	answer,
	timeout,
	advance,
}: Props) {
	const assignment = adventure.assignments[star - 1];
	const q = bank.get(assignment.questionId);
	const timed = timedMode(adventure.mode);
	const easy = adventure.mode === "easy";
	const closed = Boolean(rewarded || missed);
	const [readAloud, setReadAloud] = useState(readReadAloud);
	const [left, setLeft] = useState(() =>
		Math.max(0, Math.ceil(remainingQuestionMs(adventure) / 1000)),
	);

	const timeoutRef = useRef(timeout);
	timeoutRef.current = timeout;

	useEffect(() => {
		if (!timed || closed) return;
		const tick = () => {
			const remain = remainingQuestionMs(adventure);
			setLeft(Math.max(0, Math.ceil(remain / 1000)));
			if (remain <= 0) {
				timeoutRef.current();
				return true;
			}
			return false;
		};
		if (tick()) return;
		const id = window.setInterval(() => {
			if (tick()) window.clearInterval(id);
		}, 100);
		return () => window.clearInterval(id);
	}, [adventure, closed, timed]);

	useEffect(() => {
		if (!easy || closed || !readAloud || !q) {
			stopSpeaking();
			return;
		}
		speakLines([q.prompt, ...assignment.optionOrder]);
		return () => stopSpeaking();
	}, [assignment.optionOrder, closed, easy, q, readAloud]);

	if (!q) return null;
	const pictured = new Set([
		"Red flower",
		"Blue flower",
		"Yellow flower",
		"Pink flower",
		"Purple flower",
		"Green butterfly",
		"Blue butterfly",
		"Pink butterfly",
		"Yellow leaf",
		"Red leaf",
		"Green leaf",
		"Yellow sun",
		"Pink sun",
		"Blue sun",
		"Triangle",
		"Circle",
		"Square",
		"Rectangle",
		"Oval",
		"Pentagon",
		"Hexagon",
	]);
	const colours = q.options.every((option) => isColourName(option));
	const text = !colours && q.options.every((option) => !pictured.has(option));
	const words = text && q.options.some((option) => /[A-Za-z]/.test(option));
	return (
		<div className="puzzle">
			{rewarded ? (
				<div className="prize cream">
					<Sparkles />
					<div className="reward">
						<Art name="star" />
						{earnedSeed ? (
							<span
								className="seed-prize"
								role="img"
								aria-label={`${seedLabels[earnedSeed]} seed`}
							>
								<SeedFlower species={earnedSeed} />
								<BloomArt species={earnedSeed} />
							</span>
						) : null}
					</div>
					<h2 tabIndex={-1}>Wonderful!</h2>
					{earnedSeed && (
						<p className="seed-reward">
							You earned a seed! {seedLabels[earnedSeed]}
						</p>
					)}
					<button type="button" className="primary" onClick={advance}>
						Continue <Icon name="next" />
					</button>
				</div>
			) : missed ? (
				<div className="prize miss cream">
					<h2 tabIndex={-1}>
						{wrong === "timeout" ? "Time is up!" : "Nice try!"}
					</h2>
					<p>The correct answer is {q.correct}.</p>
					<p>This star stays hidden. On to the next one.</p>
					<button type="button" className="primary" onClick={advance}>
						Continue <Icon name="next" />
					</button>
				</div>
			) : (
				<>
					{timed && (
						<div
							className={`timer ${left <= 2 ? "soon" : ""}`}
							role="timer"
							aria-live="polite"
							aria-label={`${left} seconds left`}
						>
							{left}s
						</div>
					)}
					{easy && (
						<button
							type="button"
							className="read-aloud"
							aria-pressed={readAloud}
							aria-label="Read aloud"
							title={
								readAloud
									? "Turn read-aloud off"
									: "Turn read-aloud on to hear the question and choices"
							}
							onClick={() => {
								const next = !readAloud;
								setReadAloud(next);
								writeReadAloud(next);
							}}
						>
							Read aloud
						</button>
					)}
					<div className="cream question">
						<h2 tabIndex={-1}>{q.prompt}</h2>
						<Stimulus q={q} />
					</div>
					<div
						className={`choices ${words ? "words" : ""}${colours ? " colours" : ""}`}
					>
						{assignment.optionOrder.map((option) => (
							<button
								key={option}
								type="button"
								className={`answer ${wrong === option ? "retry" : ""}`}
								aria-label={option}
								disabled={closed}
								onClick={() => answer(option)}
							>
								{colours ? (
									<ColourSwatch name={option} />
								) : text ? (
									option
								) : (
									<Picture label={option} />
								)}
							</button>
						))}
					</div>
					<div role="status" aria-live="polite" className="feedback">
						{wrong && adventure.mode === "easy" && (
							<div className="hint">
								<Art name="heart" />{" "}
								<span>
									<b>Good try!</b> The correct answer is {q.correct}. {q.hint}
								</span>
							</div>
						)}
					</div>
				</>
			)}
		</div>
	);
}
