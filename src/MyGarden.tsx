import { type ReactNode, useMemo, useState } from "react";
import type { Character } from "./game";
import {
	activePatch,
	canAddPatch,
	type DecorationId,
	decorationIds,
	decorationLabels,
	decorationUnlocks,
	type GardenState,
	gardenInstruction,
	latestPatch,
	type Plot,
	plotLabel,
	type SeedType,
	seedLabels,
	seedTotal,
	seedTypes,
	starsUntilUnlock,
	unlockedDecorations,
} from "./garden";
import { Art, Explorer, Icon } from "./Pictures";
import { possessive } from "./player";

function SeedArt({ species }: { species: SeedType }) {
	if (species === "rose")
		return (
			<svg viewBox="0 0 64 64" aria-hidden="true" className="seed-art">
				<circle cx="32" cy="28" r="16" fill="#e23b4a" />
				<circle cx="32" cy="28" r="8" fill="#ff8aa0" />
				<path d="M32 42c-8 8-18 10-18 10s8-2 14-8" fill="#2f8a32" />
				<path d="M32 42c8 8 18 10 18 10s-8-2-14-8" fill="#3ea043" />
			</svg>
		);
	if (species === "daisy")
		return (
			<svg viewBox="0 0 64 64" aria-hidden="true" className="seed-art">
				{[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
					<ellipse
						key={deg}
						cx="32"
						cy="16"
						rx="6"
						ry="12"
						fill="#fffdf6"
						stroke="#e6d7b0"
						transform={`rotate(${deg} 32 32)`}
					/>
				))}
				<circle cx="32" cy="32" r="8" fill="#f2c230" />
			</svg>
		);
	return (
		<svg viewBox="0 0 64 64" aria-hidden="true" className="seed-art">
			{[0, 40, 80, 120, 160, 200, 240, 280, 320].map((deg) => (
				<ellipse
					key={deg}
					cx="32"
					cy="14"
					rx="7"
					ry="13"
					fill="#f0b429"
					transform={`rotate(${deg} 32 32)`}
				/>
			))}
			<circle cx="32" cy="32" r="10" fill="#6b3a12" />
		</svg>
	);
}

function BloomArt({ species }: { species: SeedType }) {
	if (species === "rose") return <Art name="red-flower" alt="" />;
	if (species === "daisy")
		return (
			<svg viewBox="0 0 80 96" aria-hidden="true" className="bloom-art">
				<path d="M40 50v40" stroke="#2f8a32" strokeWidth="5" />
				{[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
					<ellipse
						key={deg}
						cx="40"
						cy="18"
						rx="8"
						ry="16"
						fill="#fffef8"
						stroke="#ead9b0"
						transform={`rotate(${deg} 40 40)`}
					/>
				))}
				<circle cx="40" cy="40" r="10" fill="#f2c230" />
			</svg>
		);
	return (
		<svg viewBox="0 0 80 96" aria-hidden="true" className="bloom-art">
			<path d="M40 52v38" stroke="#2f8a32" strokeWidth="5" />
			{[0, 36, 72, 108, 144, 180, 216, 252, 288, 324].map((deg) => (
				<ellipse
					key={deg}
					cx="40"
					cy="16"
					rx="8"
					ry="16"
					fill="#f0b429"
					transform={`rotate(${deg} 40 40)`}
				/>
			))}
			<circle cx="40" cy="40" r="12" fill="#6b3a12" />
		</svg>
	);
}

function PlotFace({ plot }: { plot: Plot }) {
	if (plot.stage === "empty")
		return (
			<span className="plot-plus" aria-hidden="true">
				+
			</span>
		);
	if (plot.stage === "sprout")
		return (
			<>
				<Art name="sprout" alt="" />
				<span className="plot-water" aria-hidden="true">
					💧
				</span>
			</>
		);
	return <BloomArt species={plot.species} />;
}

function DecorationArt({ id }: { id: DecorationId }) {
	if (id === "butterfly") return <Art name="butterfly" alt="" />;
	if (id === "birdhouse")
		return (
			<svg viewBox="0 0 64 64" aria-hidden="true" className="decor-art">
				<path d="M32 8 8 28h48Z" fill="#c4532a" />
				<rect x="16" y="28" width="32" height="26" rx="3" fill="#f0d2a0" />
				<circle cx="32" cy="40" r="6" fill="#5a2e1c" />
				<rect x="30" y="50" width="4" height="10" fill="#8a5a2b" />
			</svg>
		);
	return (
		<svg viewBox="0 0 64 64" aria-hidden="true" className="decor-art">
			<ellipse cx="16" cy="40" rx="10" ry="6" fill="#c8b59a" />
			<ellipse cx="32" cy="34" rx="10" ry="6" fill="#d7c4a8" />
			<ellipse cx="48" cy="40" rx="10" ry="6" fill="#c8b59a" />
		</svg>
	);
}

type Props = {
	garden: GardenState;
	character: Character;
	playerName: string;
	sound: ReactNode;
	notice: string;
	happy: boolean;
	onHome: () => void;
	onPlay: () => void;
	onSelectPatch: (patchId: string) => void;
	onAddPatch: () => void;
	onPlant: (plotId: string, species: SeedType | null) => void;
	onWater: (plotId: string) => void;
	onBloomTap: (species: SeedType) => void;
	onToggleDecoration: (id: DecorationId) => void;
	onNeedSeed: () => void;
};

export function MyGarden({
	garden,
	character,
	playerName,
	sound,
	notice,
	happy,
	onHome,
	onPlay,
	onSelectPatch,
	onAddPatch,
	onPlant,
	onWater,
	onBloomTap,
	onToggleDecoration,
	onNeedSeed,
}: Props) {
	const [selected, setSelected] = useState<SeedType | null>(null);
	const [decorating, setDecorating] = useState(false);
	const patch = activePatch(garden);
	const patchIndex = garden.patches.findIndex((entry) => entry.id === patch.id);
	const unlocked = unlockedDecorations(garden.stars);
	const instruction = gardenInstruction(garden, selected);
	const showNewPatch =
		canAddPatch(garden) && patch.id === latestPatch(garden).id;
	const seeds = seedTotal(garden);

	const selectedLabel = useMemo(
		() => (selected ? seedLabels[selected] : ""),
		[selected],
	);

	function chooseSeed(species: SeedType) {
		if (garden.seeds[species] < 1) return;
		setSelected((current) => (current === species ? current : species));
	}

	function tapPlot(plot: Plot) {
		if (plot.stage === "empty") {
			if (!selected) {
				onNeedSeed();
				return;
			}
			onPlant(plot.id, selected);
			if (garden.seeds[selected] <= 1) setSelected(null);
			return;
		}
		if (plot.stage === "sprout") {
			onWater(plot.id);
			return;
		}
		onBloomTap(plot.species);
	}

	return (
		<div className="my-garden">
			<header className="garden-head">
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
				<div className="garden-title">
					<h1 className="sign" tabIndex={-1}>
						My Garden
					</h1>
					<p className="garden-welcome">
						{playerName ? `${possessive(playerName)} garden` : "My garden"}
					</p>
				</div>
				<div className="garden-badges">
					<div className="badge seed-badge">
						<span aria-hidden="true">🌱</span>
						{seeds} {seeds === 1 ? "seed" : "seeds"}
					</div>
					<div className="badge">
						<Art name="star" />
						{garden.stars} {garden.stars === 1 ? "star" : "stars"}
					</div>
				</div>
			</header>
			{garden.patches.length > 1 && (
				<div className="patch-nav">
					<button
						type="button"
						className="secondary"
						aria-label="Previous patch"
						disabled={patchIndex <= 0}
						onClick={() =>
							onSelectPatch(garden.patches[patchIndex - 1]?.id ?? patch.id)
						}
					>
						Previous
					</button>
					<p>
						Patch {patchIndex + 1} of {garden.patches.length}
					</p>
					<button
						type="button"
						className="secondary"
						aria-label="Next patch"
						disabled={patchIndex >= garden.patches.length - 1}
						onClick={() =>
							onSelectPatch(garden.patches[patchIndex + 1]?.id ?? patch.id)
						}
					>
						Next
					</button>
				</div>
			)}
			<div className="garden-stage">
				<div className={`garden-explorer ${happy ? "happy" : ""}`}>
					<Explorer
						character={character}
						pose={happy ? "jump" : "wave"}
						playerName={playerName}
					/>
					<span className="watering-can" aria-hidden="true">
						<svg viewBox="0 0 64 48" aria-hidden="true">
							<rect x="8" y="16" width="28" height="20" rx="6" fill="#3aa0d8" />
							<path
								d="M36 22h12l8 8"
								fill="none"
								stroke="#3aa0d8"
								strokeWidth="5"
							/>
							<path
								d="M14 16c0-8 16-8 16 0"
								fill="none"
								stroke="#2b7eae"
								strokeWidth="4"
							/>
						</svg>
					</span>
				</div>
				<div className="plot-grid">
					{patch.plots.map((plot, index) => (
						<button
							key={plot.id}
							type="button"
							className={`plot ${plot.stage}`}
							aria-label={plotLabel(plot, index)}
							onClick={() => tapPlot(plot)}
						>
							<span className="plot-soil" />
							<PlotFace plot={plot} />
						</button>
					))}
				</div>
				<div className="garden-decor" aria-hidden="true">
					{patch.decorations.includes("butterfly") && (
						<span className="decor butterfly">
							<Art name="butterfly" alt="" />
						</span>
					)}
					{patch.decorations.includes("birdhouse") && (
						<span className="decor birdhouse">
							<DecorationArt id="birdhouse" />
						</span>
					)}
					{patch.decorations.includes("stepping-stones") && (
						<span className="decor stones">
							<DecorationArt id="stepping-stones" />
						</span>
					)}
				</div>
			</div>
			<p className="garden-hint" role="status">
				{instruction}
				{selectedLabel ? ` ${selectedLabel} is ready.` : ""}
			</p>
			<div className="garden-tray">
				<p className="choose-seed">Choose a seed</p>
				<div className="seed-row">
					{seedTypes.map((species) => {
						const count = garden.seeds[species];
						const pressed = selected === species;
						return (
							<button
								key={species}
								type="button"
								className={`seed-packet ${species}${pressed ? " selected" : ""}`}
								aria-pressed={pressed}
								aria-label={`${seedLabels[species]} seeds, ${count} available`}
								disabled={count < 1}
								onClick={() => chooseSeed(species)}
							>
								<SeedArt species={species} />
								<b>{seedLabels[species]}</b>
								<small>×{count}</small>
								{pressed && <Icon name="check" />}
							</button>
						);
					})}
				</div>
				<div className="garden-actions">
					<button
						type="button"
						className="secondary"
						onClick={() => setDecorating(true)}
					>
						Decorate
					</button>
					{showNewPatch && (
						<button type="button" className="secondary" onClick={onAddPatch}>
							New patch
						</button>
					)}
					<button type="button" className="primary" onClick={onPlay}>
						<Icon name="play" /> Play & earn seeds
					</button>
				</div>
			</div>
			<p className="sr-only" aria-live="polite">
				{notice}
			</p>
			{decorating && (
				<div
					className="decorate-prompt"
					role="dialog"
					aria-modal="true"
					aria-labelledby="decorate-title"
				>
					<h2 id="decorate-title">Decorate</h2>
					<div className="decor-list">
						{decorationIds.map((id) => {
							const open = unlocked.includes(id);
							const active = patch.decorations.includes(id);
							const more = starsUntilUnlock(garden.stars, id);
							return (
								<button
									key={id}
									type="button"
									className={`decor-card${active ? " active" : ""}`}
									aria-pressed={open ? active : undefined}
									disabled={!open}
									onClick={() => onToggleDecoration(id)}
								>
									<DecorationArt id={id} />
									<b>{decorationLabels[id]}</b>
									<small>
										{open
											? active
												? "On"
												: "Off"
											: `${more} more ${more === 1 ? "star" : "stars"}`}
									</small>
									{!open && (
										<span>Unlocks at {decorationUnlocks[id]} stars</span>
									)}
								</button>
							);
						})}
					</div>
					<button
						type="button"
						className="primary"
						onClick={() => setDecorating(false)}
					>
						Close
					</button>
				</div>
			)}
		</div>
	);
}
