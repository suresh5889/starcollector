import type { ReactNode } from "react";
import type { Character } from "./game";
import { Art, Explorer, Icon } from "./Pictures";
import {
	type Mode,
	modes,
	type WorldId,
	worldIds,
	worldLabels,
} from "./questions";

const modeLabels: Record<Mode, { title: string; ages: string }> = {
	easy: { title: "Easy", ages: "Ages 3–5" },
	medium: { title: "Medium", ages: "Ages 5–8" },
	hard: { title: "Hard", ages: "Ages 9+" },
};

const worldArt: Record<WorldId, string> = {
	maths: "world-maths",
	shapes: "world-shapes",
	logic: "world-logic",
	colours: "world-colours",
	words: "world-words",
	rainbow: "world-rainbow",
};

function WorldIcon({ world }: { world: WorldId }) {
	if (world === "maths")
		return (
			<svg viewBox="0 0 32 32" aria-hidden="true" className="world-icon-art">
				<rect x="5" y="4" width="22" height="24" rx="4" fill="#5b8def" />
				<rect x="8" y="7" width="16" height="6" rx="1.5" fill="#eef5ff" />
				<circle cx="11" cy="18" r="1.7" fill="#fff" />
				<circle cx="16" cy="18" r="1.7" fill="#fff" />
				<circle cx="21" cy="18" r="1.7" fill="#fff" />
				<circle cx="11" cy="23" r="1.7" fill="#fff" />
				<circle cx="16" cy="23" r="1.7" fill="#fff" />
				<circle cx="21" cy="23" r="1.7" fill="#ffd24a" />
			</svg>
		);
	if (world === "shapes")
		return (
			<svg viewBox="0 0 32 32" aria-hidden="true" className="world-icon-art">
				<polygon points="8,6 14,16 2,16" fill="#f25b6a" />
				<rect x="16" y="5" width="11" height="11" rx="2" fill="#f0c12e" />
				<circle cx="11" cy="24" r="6" fill="#3d8ef0" />
				<polygon points="24,18 30,29 18,29" fill="#ef6ad4" />
			</svg>
		);
	if (world === "logic")
		return (
			<svg viewBox="0 0 32 32" aria-hidden="true" className="world-icon-art">
				<path d="M6 8h9v5a3 3 0 1 0 0 6v5H6V19a3 3 0 1 1 0-6Z" fill="#4caf50" />
				<path
					d="M17 8h9v5a3 3 0 1 1 0 6v5h-9v-5a3 3 0 1 0 0-6Z"
					fill="#8bc34a"
				/>
			</svg>
		);
	if (world === "colours")
		return (
			<svg viewBox="0 0 32 32" aria-hidden="true" className="world-icon-art">
				<ellipse cx="16" cy="17" rx="12" ry="10" fill="#f4d7a1" />
				<circle cx="11" cy="14" r="2.4" fill="#f25b6a" />
				<circle cx="16" cy="12" r="2.4" fill="#f0c12e" />
				<circle cx="21" cy="14" r="2.4" fill="#3d8ef0" />
				<circle cx="13" cy="20" r="2.4" fill="#4caf50" />
				<circle cx="19" cy="20" r="2.4" fill="#9b59d0" />
			</svg>
		);
	if (world === "words")
		return (
			<svg viewBox="0 0 32 32" aria-hidden="true" className="world-icon-art">
				<path d="M5 7h10v19H7a2 2 0 0 1-2-2Z" fill="#6d4ad6" />
				<path d="M17 7h10v17a2 2 0 0 1-2 2H17Z" fill="#8b6cf0" />
				<path d="M16 7v19" stroke="#fff4c8" strokeWidth="1.6" />
			</svg>
		);
	return (
		<svg viewBox="0 0 32 32" aria-hidden="true" className="world-icon-art">
			<path
				d="M4 22c4-10 20-10 24 0"
				fill="none"
				stroke="#f25b6a"
				strokeWidth="3"
			/>
			<path
				d="M6 22c3.5-8 16.5-8 20 0"
				fill="none"
				stroke="#f0c12e"
				strokeWidth="3"
			/>
			<path
				d="M8 22c3-6 13-6 16 0"
				fill="none"
				stroke="#3d8ef0"
				strokeWidth="3"
			/>
			<polygon
				points="25,6 26.2,9.2 29.6,9.2 26.9,11.2 27.9,14.4 25,12.5 22.1,14.4 23.1,11.2 20.4,9.2 23.8,9.2"
				fill="#ffd24a"
			/>
		</svg>
	);
}

type Props = {
	character: Character;
	playerName: string;
	sound: ReactNode;
	mode: Mode;
	gardenStars: number;
	continueWorld?: WorldId | null;
	continueMode?: Mode | null;
	onHome: () => void;
	onGarden: () => void;
	onMode: (mode: Mode) => void;
	onWorld: (world: WorldId) => void;
	onContinue?: () => void;
};

export function LearningWorlds({
	character,
	playerName,
	sound,
	mode,
	gardenStars,
	continueWorld,
	continueMode,
	onHome,
	onGarden,
	onMode,
	onWorld,
	onContinue,
}: Props) {
	const resumeMode = continueMode ?? mode;
	return (
		<div className="learning-worlds">
			<header className="worlds-head">
				<div className="tools">
					<button
						type="button"
						className="round"
						aria-label="Home"
						onClick={onHome}
					>
						<Icon name="home" />
					</button>
					{sound}
				</div>
				<h1 className="worlds-title" tabIndex={-1}>
					<span className="worlds-star" aria-hidden="true">
						★
					</span>
					Choose Your Adventure
					<span className="worlds-star" aria-hidden="true">
						★
					</span>
				</h1>
				<button
					type="button"
					className="secondary garden-link"
					onClick={onGarden}
				>
					<Art name="pink-flower" alt="" /> My Garden
				</button>
			</header>
			<fieldset className="worlds-modes">
				<legend className="sr-only">Choose difficulty</legend>
				{modes.map((id) => (
					<button
						key={id}
						type="button"
						aria-pressed={mode === id}
						aria-label={`${modeLabels[id].title}, ${modeLabels[id].ages}`}
						onClick={() => onMode(id)}
					>
						{mode === id && (
							<span className="mode-check" aria-hidden="true">
								✓
							</span>
						)}
						<b>{modeLabels[id].title}</b>
					</button>
				))}
			</fieldset>
			{continueWorld && onContinue && (
				<button
					type="button"
					className="primary continue-world"
					onClick={onContinue}
				>
					Continue {worldLabels[continueWorld].name} ·{" "}
					{modeLabels[resumeMode].title}
				</button>
			)}
			<div className="worlds-stage">
				<div className="worlds-explorer">
					<Explorer character={character} pose="wave" playerName={playerName} />
				</div>
				<div className="world-grid">
					{worldIds.map((world) => {
						const label = worldLabels[world];
						return (
							<button
								key={world}
								type="button"
								className={`world-card world-${world}`}
								aria-label={`${label.name}. ${label.description}`}
								onClick={() => onWorld(world)}
							>
								<Art className="world-art" name={worldArt[world]} alt="" />
								<span className="world-copy">
									<span className="world-icon" aria-hidden="true">
										<WorldIcon world={world} />
									</span>
									<span>
										<b>{label.name}</b>
										<small>{label.short}</small>
									</span>
								</span>
							</button>
						);
					})}
				</div>
			</div>
			<p className="worlds-stars" role="status">
				Lifetime garden stars: {gardenStars}. Round scores stay 0–10.
			</p>
		</div>
	);
}
