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

const worldIcons: Record<WorldId, string> = {
	maths: "🔢",
	shapes: "⬤",
	logic: "🧩",
	colours: "🎨",
	words: "🔤",
	rainbow: "🌈",
};

type Props = {
	character: Character;
	playerName: string;
	sound: ReactNode;
	mode: Mode;
	gardenStars: number;
	continueWorld?: WorldId | null;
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
	onHome,
	onGarden,
	onMode,
	onWorld,
	onContinue,
}: Props) {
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
					Continue {worldLabels[continueWorld].name}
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
										{worldIcons[world]}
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
				Lifetime garden stars: {gardenStars}. Round scores stay 0–5.
			</p>
		</div>
	);
}
