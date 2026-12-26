import { type Character, stars } from "./game";

const images = import.meta.glob<string>(
	[
		"./art/*.webp",
		"!./art/{sign,meadow*,trail*,clearing,worlds-bg,garden-bg*}.webp",
	],
	{ eager: true, import: "default" },
);
export function Art({
	name,
	alt = "",
	className = "",
}: {
	name: string;
	alt?: string;
	className?: string;
}) {
	return (
		<img
			draggable="false"
			className={className}
			src={images[`./art/${name}.webp`]}
			alt={alt}
		/>
	);
}

const paths = {
	play: "M5 4Q5 1 8 2L21 10Q24 12 21 14L8 22Q5 23 5 20Z",
	user: "M12 1a5.5 5.5 0 1 1-.01 0M3 19q1-6 6-6h6q5 0 6 6Q22 23 18 23H6Q2 23 3 19",
	home: "M1 10L10.5 2Q12 .7 13.5 2L23 10Q25 12 22 12H20V20Q20 22 18 22H14V15H10V22H6Q4 22 4 20V12H2Q-1 12 1 10",
	lock: "M5 10V8a7 7 0 1 1 14 0v2q2 0 2 3v7q0 2-2 2H5q-2 0-2-2v-7q0-3 2-3M8 10h8V8a4 4 0 0 0-8 0M11 17v2h2v-2a2 2 0 1 0-2 0",
	check: "M4 12L10 18L21 6",
	back: "M11 4L3 12L11 20M4 12H21",
	next: "M13 4L21 12L13 20M20 12H3",
	trash:
		"M9 3h6l1 2h5v2H3V5h5l1-2zm-3 6h12v11a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V9zm3 2v8h2v-8H9zm4 0v8h2v-8h-2z",
};
export function Icon({ name }: { name: keyof typeof paths }) {
	const line = ["check", "back", "next"].includes(name);
	return (
		<svg aria-hidden="true" className="icon" viewBox="0 0 24 24">
			<path
				d={paths[name]}
				fill={line ? "none" : "currentColor"}
				fillRule="evenodd"
				stroke={line ? "currentColor" : "none"}
				strokeLinecap="round"
				strokeLinejoin="round"
				strokeWidth="4.5"
			/>
		</svg>
	);
}

export function Explorer({
	character,
	pose,
	playerName,
}: {
	character: Character;
	pose: "wave" | "think" | "jump";
	playerName: string;
}) {
	const who = playerName || "Explorer";
	const look =
		character === "rio"
			? `${who} in blue overalls`
			: character === "violet"
				? `${who} in purple with a hat`
				: `${who} in sunny yellow`;
	return (
		<div className={`explorer ${pose}`}>
			<Art name={`${character}-${pose}`} alt={look} />
		</div>
	);
}

const flowers = ["red", "blue", "yellow", "pink", "purple"];
const gardenSlotIds = [
	"g1",
	"g2",
	"g3",
	"g4",
	"g5",
	"g6",
	"g7",
	"g8",
	"g9",
	"g10",
	"g11",
	"g12",
	"g13",
	"g14",
	"g15",
] as const;
export const gardenSlots = gardenSlotIds.length;
export function gardenBloomCount(starCount: number): number {
	const starsWon = Math.max(0, Math.min(stars.length, starCount));
	return Math.min(gardenSlots, starsWon * 3);
}
export function Plant({
	star,
	bloom = true,
}: {
	star: number;
	bloom?: boolean;
}) {
	const name = bloom ? `${flowers[(star - 1) % flowers.length]} flower` : "bud";
	return (
		<Art
			className={bloom ? "plant bloom" : "plant"}
			name={name.replace(" ", "-")}
			alt={name}
		/>
	);
}
export function FlowerBed({
	collected,
	lush = false,
}: {
	collected: number[];
	lush?: boolean;
}) {
	if (!lush) {
		return (
			<div className="bed">
				{stars.map((star) => (
					<div className="spot" key={star}>
						<Plant star={star} bloom={collected.includes(star)} />
					</div>
				))}
			</div>
		);
	}
	const blooms = gardenBloomCount(collected.length);
	return (
		<div className="bed lush">
			{gardenSlotIds.map((id, index) => {
				const star = (index % stars.length) + 1;
				const bloom = index < blooms;
				const bud = blooms === 0 && index < stars.length;
				return (
					<div className="spot" key={id}>
						{bloom ? (
							<Plant star={star} bloom />
						) : bud ? (
							<Plant star={star} bloom={false} />
						) : null}
					</div>
				);
			})}
		</div>
	);
}

const pictures: Record<string, string> = {
	"Blue butterfly": "butterfly",
	"Green leaf": "leaf",
	"Yellow sun": "sun",
};

export const colourNames = [
	"Red",
	"Blue",
	"Yellow",
	"Pink",
	"Purple",
	"Green",
	"Orange",
	"Black",
	"White",
	"Brown",
	"Grey",
	"Gray",
	"Violet",
	"Cyan",
	"Magenta",
] as const;

export function isColourName(label: string): boolean {
	return (colourNames as readonly string[]).includes(label);
}

export function ColourSwatch({ name }: { name: string }) {
	return (
		<span className="colour-choice">
			<span className={`shape ${name}`} />
			<span className="colour-name">{name}</span>
		</span>
	);
}

export function Picture({ label }: { label: string }) {
	if (
		[
			"Circle",
			"Triangle",
			"Square",
			"Rectangle",
			"Oval",
			"Pentagon",
			"Hexagon",
			...colourNames,
		].includes(label)
	)
		return <span className={`shape ${label}`} />;
	if (label === "+" || label === "?") return <span>{label}</span>;
	return (
		<Art name={pictures[label] ?? label.toLowerCase().replace(" ", "-")} />
	);
}

export function Sparkles() {
	return (
		<div className="sparkles" aria-hidden="true">
			{["a", "b", "c", "d", "e", "f", "g", "h"].map((key) => (
				<i key={key} />
			))}
		</div>
	);
}
