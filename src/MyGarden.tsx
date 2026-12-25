import { type ReactNode, useMemo, useState } from "react";
import {
	BloomArt,
	DecorationArt,
	PacketShell,
	PicketFence,
	SeedFlower,
	SeedPouch,
	WateringCan,
} from "./GardenArt";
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
	if (plot.species === "rose") return <Art name="red-flower" alt="" />;
	return <BloomArt species={plot.species} />;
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
						<SeedPouch />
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
						<WateringCan pouring={happy} />
					</span>
				</div>
				<div className="garden-beds">
					<span className="picket-fence">
						<PicketFence />
					</span>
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
								<DecorationArt id="butterfly" />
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
			</div>
			<p className="garden-hint" role="status">
				{instruction}
				{selectedLabel ? ` ${selectedLabel} is ready.` : ""}
			</p>
			<div className="garden-tray">
				<p className="choose-seed">
					<Art name="sprout" alt="" />
					Choose a seed
				</p>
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
								<PacketShell species={species} />
								<SeedFlower species={species} />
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
						className="decorate-btn"
						onClick={() => setDecorating(true)}
					>
						<DecorationArt id="butterfly" />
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
