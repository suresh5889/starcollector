import {
	type KeyboardEvent,
	type ReactNode,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import {
	BloomArt,
	DecorationArt,
	SeedFlower,
	SeedPouch,
	SoilBed,
	SproutArt,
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
import { Art, Icon } from "./Pictures";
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
				<SproutArt />
				<span className="plot-water" aria-hidden="true">
					💧
				</span>
			</>
		);
	return <BloomArt species={plot.species} />;
}

function gardenLook(character: Character, playerName: string) {
	const who = playerName || "Explorer";
	if (character === "rio") return `${who} in blue overalls watering the garden`;
	if (character === "violet")
		return `${who} in purple with a hat watering the garden`;
	return `${who} in sunny yellow watering the garden`;
}

type Props = {
	garden: GardenState;
	character: Character;
	playerName: string;
	sound: ReactNode;
	notice: string;
	happy: boolean;
	giftPrompt: boolean;
	onHome: () => void;
	onPlay: () => void;
	onSelectPatch: (patchId: string) => void;
	onAddPatch: () => void;
	onPlant: (plotId: string, species: SeedType | null) => void;
	onWater: (plotId: string) => void;
	onBloomTap: (species: SeedType) => void;
	onToggleDecoration: (id: DecorationId) => void;
	onNeedSeed: () => void;
	onDismissGift: () => void;
};

export function MyGarden({
	garden,
	character,
	playerName,
	sound,
	notice,
	happy,
	giftPrompt,
	onHome,
	onPlay,
	onSelectPatch,
	onAddPatch,
	onPlant,
	onWater,
	onBloomTap,
	onToggleDecoration,
	onNeedSeed,
	onDismissGift,
}: Props) {
	const [selected, setSelected] = useState<SeedType | null>(null);
	const [decorating, setDecorating] = useState(false);
	const [pouchOpen, setPouchOpen] = useState(() => seedTotal(garden) > 0);
	const [pickerPlot, setPickerPlot] = useState<string | null>(null);
	const [sparklePlot, setSparklePlot] = useState<string | null>(null);
	const decorateClose = useRef<HTMLButtonElement>(null);
	const decorateButton = useRef<HTMLButtonElement>(null);
	const decorateDialog = useRef<HTMLDialogElement>(null);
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
	const visibleHint =
		seeds === 0 && notice !== "You have no seeds yet. Play to earn one!"
			? instruction
			: notice || instruction;

	useEffect(() => {
		if (decorating) {
			decorateDialog.current?.showModal();
			decorateClose.current?.focus();
			return;
		}
		if (decorateDialog.current?.open) decorateDialog.current.close();
	}, [decorating]);

	useEffect(() => {
		if (seedTotal(garden) > 0) setPouchOpen(true);
	}, [garden]);

	useEffect(() => {
		if (!sparklePlot) return;
		const timer = window.setTimeout(() => setSparklePlot(null), 900);
		return () => window.clearTimeout(timer);
	}, [sparklePlot]);

	const patchId = patch.id;
	useEffect(() => {
		if (!patchId) return;
		setPickerPlot(null);
		setSelected(null);
	}, [patchId]);

	function closeDecorate() {
		setDecorating(false);
		decorateButton.current?.focus();
	}

	function trapDecorateTab(event: KeyboardEvent<HTMLDialogElement>) {
		if (event.key !== "Tab") return;
		const dialog = event.currentTarget;
		const focusable = [
			...dialog.querySelectorAll<HTMLElement>(
				"button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])",
			),
		];
		if (focusable.length === 0) {
			event.preventDefault();
			dialog.focus();
			return;
		}
		const first = focusable[0];
		const last = focusable[focusable.length - 1];
		const active = document.activeElement;
		if (event.shiftKey && (active === first || !dialog.contains(active))) {
			event.preventDefault();
			last.focus();
			return;
		}
		if (!event.shiftKey && (active === last || !dialog.contains(active))) {
			event.preventDefault();
			first.focus();
		}
	}

	function chooseSeed(species: SeedType) {
		if (garden.seeds[species] < 1) return;
		setSelected(species);
		setPouchOpen(true);
		if (pickerPlot) {
			onPlant(pickerPlot, species);
			setPickerPlot(null);
			setSelected(null);
			setPouchOpen(false);
		}
	}

	function tapPlot(plot: Plot) {
		if (plot.stage === "empty") {
			if (seedTotal(garden) === 0) {
				onNeedSeed();
				return;
			}
			if (!selected) {
				setPickerPlot(plot.id);
				setPouchOpen(true);
				return;
			}
			onPlant(plot.id, selected);
			if (garden.seeds[selected] <= 1) setSelected(null);
			setPickerPlot(null);
			return;
		}
		if (plot.stage === "sprout") {
			onWater(plot.id);
			return;
		}
		setSparklePlot(plot.id);
		onBloomTap(plot.species);
	}

	const picker = pouchOpen || Boolean(pickerPlot);

	return (
		<div className="my-garden living-garden">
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
					<p className="garden-brand">
						<span aria-hidden="true">★</span> Star Collector{" "}
						<span aria-hidden="true">★</span>
					</p>
					<h1 className="garden-wood" tabIndex={-1}>
						<span className="garden-wood-flower left" aria-hidden="true" />
						My Garden
						<span className="garden-wood-flower right" aria-hidden="true" />
					</h1>
					<p className="garden-welcome">
						{playerName ? `${possessive(playerName)} garden` : "My garden"}
					</p>
				</div>
				<div className="garden-badges">
					<div className="badge star-badge">
						<Art name="star" />
						{garden.stars} {garden.stars === 1 ? "star" : "stars"}
					</div>
					<button
						type="button"
						className="badge seed-badge"
						aria-expanded={picker}
						aria-label={`Seed pouch, ${seeds} ${seeds === 1 ? "seed" : "seeds"}`}
						onClick={() => {
							setPouchOpen((open) => !open);
							if (pouchOpen) setPickerPlot(null);
						}}
					>
						<SeedPouch />
						{seeds} {seeds === 1 ? "seed" : "seeds"}
					</button>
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
			<div className="living-scene">
				<div className={`garden-explorer ${happy ? "happy" : ""}`}>
					<div className="explorer garden-pose">
						<Art
							name={`${character}-garden`}
							alt={gardenLook(character, playerName)}
						/>
					</div>
				</div>
				<div className="plot-anchors">
					{patch.plots.map((plot, index) => (
						<button
							key={plot.id}
							type="button"
							className={`plot ${plot.stage}${sparklePlot === plot.id ? " sparkle" : ""}`}
							aria-label={plotLabel(plot, index)}
							onClick={() => tapPlot(plot)}
						>
							<SoilBed />
							<PlotFace plot={plot} />
						</button>
					))}
				</div>
				<div className="garden-decor" aria-hidden="true">
					<span className="ambient bird">🐦</span>
					<span className="ambient fly">🦋</span>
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
			{giftPrompt && (
				<div className="gift-prompt" role="status">
					<p>Your first seed is a gift! Tap a spot to plant.</p>
					<button type="button" className="primary" onClick={onDismissGift}>
						OK
					</button>
				</div>
			)}
			<div className="garden-dock">
				<div className="garden-pouch">
					<button
						type="button"
						className="badge pouch-toggle"
						aria-expanded={picker}
						aria-label="Open seed pouch"
						onClick={() => {
							setPouchOpen((open) => !open);
							if (pouchOpen) setPickerPlot(null);
						}}
					>
						<SeedPouch />
						Seed pouch
					</button>
					{picker && (
						<div
							className="seed-sheet"
							role="dialog"
							aria-label="Choose a seed"
						>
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
										<SeedFlower species={species} />
										<b>{seedLabels[species]}</b>
										<small>×{count}</small>
									</button>
								);
							})}
						</div>
					)}
				</div>
				<p className="garden-hint" role="status">
					{visibleHint}
					{selectedLabel ? ` ${selectedLabel} is ready.` : ""}
				</p>
				{seeds === 0 && (
					<button type="button" className="primary" onClick={onPlay}>
						Play to earn a seed
					</button>
				)}
				<div className="garden-actions living-actions">
					<button
						ref={decorateButton}
						type="button"
						className="decorate-btn"
						onClick={() => setDecorating(true)}
					>
						<span aria-hidden="true">🎨</span>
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
			<dialog
				ref={decorateDialog}
				className="decorate-prompt"
				aria-labelledby="decorate-title"
				tabIndex={-1}
				onKeyDown={trapDecorateTab}
				onCancel={(event) => {
					event.preventDefault();
					closeDecorate();
				}}
				onClose={closeDecorate}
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
								{!open && <span>Unlocks at {decorationUnlocks[id]} stars</span>}
							</button>
						);
					})}
				</div>
				<button
					ref={decorateClose}
					type="button"
					className="primary"
					onClick={closeDecorate}
				>
					Close
				</button>
			</dialog>
		</div>
	);
}
