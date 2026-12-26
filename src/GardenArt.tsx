import type { DecorationId, SeedType } from "./garden";

export function WateringCan({ pouring = false }: { pouring?: boolean }) {
	return (
		<svg viewBox="0 0 120 88" aria-hidden="true" className="can-art">
			<ellipse cx="46" cy="78" rx="28" ry="6" fill="#2a6f9a33" />
			<path
				d="M22 34c0-8 8-14 24-14s24 6 24 14v28c0 8-8 14-24 14S22 70 22 62Z"
				fill="#3aa7e0"
			/>
			<path
				d="M26 36c2-6 10-10 20-10s18 4 20 10"
				fill="none"
				stroke="#7fd0f5"
				strokeWidth="4"
			/>
			<path
				d="M34 22c0-12 24-12 24 0"
				fill="none"
				stroke="#2b7eae"
				strokeWidth="6"
				strokeLinecap="round"
			/>
			<path
				d="M70 40h18l16 14"
				fill="none"
				stroke="#2f97cc"
				strokeWidth="8"
				strokeLinecap="round"
			/>
			<ellipse cx="108" cy="58" rx="8" ry="6" fill="#57b6e6" />
			<circle cx="104" cy="56" r="1.6" fill="#1f6f99" />
			<circle cx="110" cy="58" r="1.6" fill="#1f6f99" />
			<circle cx="107" cy="61" r="1.6" fill="#1f6f99" />
			{pouring && (
				<>
					<path
						d="M108 64c2 8 0 14-4 18"
						fill="none"
						stroke="#7ec8f0"
						strokeWidth="3"
						strokeLinecap="round"
					/>
					<circle cx="102" cy="84" r="2.4" fill="#7ec8f0" />
					<circle cx="110" cy="80" r="2" fill="#9ad6f5" />
				</>
			)}
		</svg>
	);
}

export function PicketFence() {
	const pickets = Array.from({ length: 18 }, (_, index) => 18 + index * 42);
	return (
		<svg
			viewBox="0 0 780 150"
			aria-hidden="true"
			className="fence-art"
			preserveAspectRatio="none"
		>
			<rect x="8" y="58" width="764" height="10" rx="3" fill="#f4f1ea" />
			<rect x="8" y="108" width="764" height="10" rx="3" fill="#ece7dc" />
			{pickets.map((x) => (
				<g key={x}>
					<path
						d={`M${x} 28 L${x + 14} 16 L${x + 28} 28 V132 H${x} Z`}
						fill="#fffdf8"
						stroke="#e4dccb"
						strokeWidth="2"
					/>
				</g>
			))}
			<rect x="4" y="24" width="16" height="118" rx="3" fill="#f7f4ee" />
			<rect x="760" y="24" width="16" height="118" rx="3" fill="#f7f4ee" />
		</svg>
	);
}

export function SoilBed() {
	return (
		<svg viewBox="0 0 220 100" aria-hidden="true" className="soil-bed">
			<ellipse cx="110" cy="82" rx="100" ry="14" fill="#2a541855" />
			<ellipse cx="110" cy="58" rx="78" ry="28" fill="#6a3a16" />
			<ellipse cx="110" cy="54" rx="66" ry="22" fill="#8d5426" />
			<ellipse cx="110" cy="52" rx="50" ry="16" fill="#a56a32" />
			<ellipse cx="96" cy="48" rx="22" ry="6" fill="#c48445" opacity="0.4" />
			<circle cx="34" cy="62" r="13" fill="#d9ccb6" />
			<circle cx="52" cy="76" r="12" fill="#c4b59e" />
			<circle cx="76" cy="84" r="13" fill="#e2d6c2" />
			<circle cx="104" cy="88" r="13" fill="#cbbda6" />
			<circle cx="132" cy="86" r="13" fill="#ddd0ba" />
			<circle cx="158" cy="78" r="12" fill="#b9aa93" />
			<circle cx="180" cy="64" r="13" fill="#d4c6b0" />
			<circle cx="28" cy="46" r="12" fill="#cfc1ab" />
			<circle cx="188" cy="46" r="12" fill="#e6dac6" />
			<circle cx="48" cy="36" r="11" fill="#b7a890" />
			<circle cx="168" cy="34" r="11" fill="#c8b9a2" />
			<circle cx="78" cy="28" r="10" fill="#ddd0ba" />
			<circle cx="140" cy="28" r="10" fill="#c4b59e" />
			<path
				d="M30 78c-2-12 6-18 12-20-2 8 2 14 8 18-8 4-14 4-20 2Z"
				fill="#4ea03a"
			/>
			<path
				d="M178 76c2-12-4-18-10-20 2 8-2 14-8 18 8 4 14 4 18 2Z"
				fill="#3d8c30"
			/>
			<path
				d="M58 88c-4-10 4-16 10-18-2 8 2 14 6 18-8 2-12 2-16 0Z"
				fill="#4ea03a"
			/>
			<path
				d="M154 88c4-10-2-16-8-18 2 8-2 14-6 18 8 2 12 2 14 0Z"
				fill="#3d8c30"
			/>
		</svg>
	);
}

export function SproutArt() {
	return (
		<svg
			viewBox="0 0 120 140"
			aria-hidden="true"
			className="bloom-art sprout-art"
		>
			<path
				d="M60 124c0-22 1-40 1-58"
				fill="none"
				stroke="#2f8a32"
				strokeWidth="7"
				strokeLinecap="round"
			/>
			<path d="M60 78c-22-6-36-22-32-38 20 6 30 20 32 32Z" fill="#4caf45" />
			<path d="M61 72c22-8 38-22 34-40-22 8-32 22-34 34Z" fill="#3d9a3a" />
			<path d="M60 92c-14 2-22 10-24 18 12-2 20-8 24-14Z" fill="#2f8a32" />
			<path d="M61 96c14 2 22 10 24 18-12-2-20-8-24-14Z" fill="#3ea043" />
		</svg>
	);
}

export function SeedPouch() {
	return (
		<svg viewBox="0 0 48 48" aria-hidden="true" className="pouch-art">
			<path d="M14 16c0-6 20-6 20 0v4H14Z" fill="#d7b07a" />
			<path
				d="M10 20h28l-3 20c-.4 3-3 5-6 5H19c-3 0-5.6-2-6-5Z"
				fill="#c9954a"
			/>
			<path
				d="M18 28c4 6 8 6 12 0"
				fill="none"
				stroke="#8a5a22"
				strokeWidth="2"
			/>
			<circle cx="24" cy="14" r="4" fill="#5aaa3a" />
			<path d="M24 10c2-4 6-5 8-4-3 2-4 4-4 6" fill="#3e8a2c" />
		</svg>
	);
}

export function PacketShell({ species }: { species: SeedType }) {
	const fill =
		species === "rose"
			? "#ffd5e0"
			: species === "daisy"
				? "#d7eeff"
				: "#ffe7a3";
	const top =
		species === "rose"
			? "#f3a8bc"
			: species === "daisy"
				? "#9fd0f2"
				: "#f0c85a";
	return (
		<svg
			viewBox="0 0 90 124"
			aria-hidden="true"
			className="packet-shell"
			preserveAspectRatio="none"
		>
			<path
				d="M10 22h70v90c0 6-5 10-11 10H21c-6 0-11-4-11-10Z"
				fill={fill}
				stroke="#fff8e8"
				strokeWidth="3"
			/>
			<path
				d="M8 22 14 8h8l4 8 4-8h8l4 8 4-8h8l4 8 4-8h8l4 8 4-8h8l6 14Z"
				fill={top}
			/>
			<rect x="20" y="34" width="50" height="46" rx="8" fill="#fffdf6" />
		</svg>
	);
}

function RoseHead({
	cx,
	cy,
	scale = 1,
}: {
	cx: number;
	cy: number;
	scale?: number;
}) {
	return (
		<g transform={`translate(${cx} ${cy}) scale(${scale})`}>
			<path
				d="M0-18c8 0 16 6 16 14 0 10-8 18-16 18S-16 6-16-4c0-8 8-14 16-14Z"
				fill="#9e1430"
			/>
			<path
				d="M-14-2c-2-8 6-14 14-12 4-6 14-2 14 6 6 2 8 12 2 16-2 8-12 12-18 8-8 2-14-6-12-18Z"
				fill="#d42440"
			/>
			<path
				d="M-8-4c0-6 6-10 12-8 6-2 12 4 10 10 2 6-4 12-10 10-6 2-12-4-12-12Z"
				fill="#ef4b5c"
			/>
			<path d="M-4-2c2-6 10-6 12 0-2 6-10 6-12 0Z" fill="#ff8aa0" />
			<circle cx="2" cy="-1" r="2.2" fill="#ffe0e6" />
			<path d="M-14 10c-8 3-14 8-16 12 8-2 14-6 18-10Z" fill="#2f8a32" />
			<path d="M14 10c8 3 14 8 16 12-8-2-14-6-18-10Z" fill="#3ea043" />
		</g>
	);
}

function DaisyHead({
	cx,
	cy,
	scale = 1,
}: {
	cx: number;
	cy: number;
	scale?: number;
}) {
	return (
		<g transform={`translate(${cx} ${cy}) scale(${scale})`}>
			{[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
				<ellipse
					key={deg}
					cx="0"
					cy="-16"
					rx="6.5"
					ry="15"
					fill="#fffef8"
					stroke="#ead9b0"
					strokeWidth="1.1"
					transform={`rotate(${deg})`}
				/>
			))}
			<circle cx="0" cy="0" r="10" fill="#f2c230" />
			<circle cx="0" cy="0" r="5.5" fill="#e0a81a" />
		</g>
	);
}

function SunflowerHead({
	cx,
	cy,
	scale = 1,
}: {
	cx: number;
	cy: number;
	scale?: number;
}) {
	return (
		<g transform={`translate(${cx} ${cy}) scale(${scale})`}>
			{[
				0, 24, 48, 72, 96, 120, 144, 168, 192, 216, 240, 264, 288, 312, 336,
			].map((deg) => (
				<ellipse
					key={deg}
					cx="0"
					cy="-22"
					rx="7"
					ry="18"
					fill="#f0b429"
					transform={`rotate(${deg})`}
				/>
			))}
			{[12, 36, 60, 84, 108, 132, 156, 180, 204, 228, 252, 276, 300, 324].map(
				(deg) => (
					<ellipse
						key={deg}
						cx="0"
						cy="-16"
						rx="5"
						ry="12"
						fill="#ffd24a"
						transform={`rotate(${deg})`}
					/>
				),
			)}
			<circle cx="0" cy="0" r="13" fill="#6b3a12" />
			<circle cx="-4" cy="-3" r="1.6" fill="#c9843a" />
			<circle cx="3" cy="-4" r="1.6" fill="#c9843a" />
			<circle cx="0" cy="3" r="1.6" fill="#c9843a" />
			<circle cx="-6" cy="3" r="1.4" fill="#a86a28" />
			<circle cx="6" cy="2" r="1.4" fill="#a86a28" />
		</g>
	);
}

export function BloomArt({ species }: { species: SeedType }) {
	if (species === "rose")
		return (
			<svg viewBox="0 0 120 150" aria-hidden="true" className="bloom-art">
				<path
					d="M60 136c0-22-1-40-1-58"
					fill="none"
					stroke="#2f8a32"
					strokeWidth="6"
					strokeLinecap="round"
				/>
				<path
					d="M42 128c0-16 2-30 8-42"
					fill="none"
					stroke="#2f8a32"
					strokeWidth="5"
					strokeLinecap="round"
				/>
				<path
					d="M80 130c0-16-2-28-8-40"
					fill="none"
					stroke="#2a7d2e"
					strokeWidth="5"
					strokeLinecap="round"
				/>
				<path d="M58 108c-16 2-28 12-32 22 14-2 24-10 32-16Z" fill="#3ea043" />
				<path d="M62 112c16 2 28 12 32 20-14-2-24-10-32-16Z" fill="#2f8a32" />
				<path d="M48 96c-12 0-22 8-26 16 12-2 20-8 26-12Z" fill="#4caf45" />
				<RoseHead cx={60} cy={52} scale={1.15} />
				<RoseHead cx={38} cy={74} scale={0.82} />
				<RoseHead cx={84} cy={76} scale={0.78} />
			</svg>
		);
	if (species === "daisy")
		return (
			<svg viewBox="0 0 120 150" aria-hidden="true" className="bloom-art">
				<path
					d="M60 136c0-24 0-44 0-62"
					fill="none"
					stroke="#2f8a32"
					strokeWidth="6"
					strokeLinecap="round"
				/>
				<path
					d="M40 132c2-20 6-36 12-50"
					fill="none"
					stroke="#2f8a32"
					strokeWidth="5"
					strokeLinecap="round"
				/>
				<path
					d="M82 132c-2-20-6-34-12-48"
					fill="none"
					stroke="#2a7d2e"
					strokeWidth="5"
					strokeLinecap="round"
				/>
				<path d="M58 110c-16 2-26 12-30 20 14-2 22-10 30-16Z" fill="#3ea043" />
				<path d="M62 114c16 2 26 10 30 18-14-2-22-8-30-14Z" fill="#2f8a32" />
				<DaisyHead cx={60} cy={48} scale={1.05} />
				<DaisyHead cx={36} cy={70} scale={0.82} />
				<DaisyHead cx={86} cy={72} scale={0.8} />
			</svg>
		);
	return (
		<svg viewBox="0 0 120 150" aria-hidden="true" className="bloom-art">
			<path
				d="M60 138c0-28 0-52 0-74"
				fill="none"
				stroke="#2f8a32"
				strokeWidth="7"
				strokeLinecap="round"
			/>
			<path d="M58 108c-20 0-34 12-38 24 16-2 28-10 38-18Z" fill="#3ea043" />
			<path d="M62 100c22 2 36 14 40 26-18-2-30-12-40-20Z" fill="#2f8a32" />
			<path d="M58 86c-14 2-24 10-28 18 12-2 20-8 28-14Z" fill="#4caf45" />
			<SunflowerHead cx={60} cy={46} scale={1.2} />
		</svg>
	);
}

export function SeedFlower({ species }: { species: SeedType }) {
	if (species === "rose")
		return (
			<svg viewBox="0 0 64 64" aria-hidden="true" className="seed-art">
				<ellipse cx="22" cy="30" rx="11" ry="13" fill="#c81e3a" />
				<ellipse cx="42" cy="30" rx="11" ry="13" fill="#c81e3a" />
				<ellipse cx="32" cy="22" rx="13" ry="11" fill="#e23b4a" />
				<ellipse cx="32" cy="36" rx="12" ry="10" fill="#b01632" />
				<circle cx="32" cy="30" r="6" fill="#9b1530" />
				<circle cx="32" cy="30" r="2.5" fill="#ffd0d8" />
				<path d="M32 42c-8 6-16 8-16 8s8-2 12-8" fill="#2f8a32" />
				<path d="M32 42c8 6 16 8 16 8s-8-2-12-8" fill="#3ea043" />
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

export function DecorationArt({ id }: { id: DecorationId }) {
	if (id === "butterfly")
		return (
			<svg viewBox="0 0 64 64" aria-hidden="true" className="decor-art">
				<ellipse cx="20" cy="28" rx="14" ry="16" fill="#5aa7e8" />
				<ellipse cx="44" cy="28" rx="14" ry="16" fill="#5aa7e8" />
				<ellipse cx="22" cy="42" rx="10" ry="10" fill="#7ec0f2" />
				<ellipse cx="42" cy="42" rx="10" ry="10" fill="#7ec0f2" />
				<rect x="30" y="18" width="4" height="30" rx="2" fill="#3b2a1c" />
				<path
					d="M32 18c-4-8-10-10-12-8"
					fill="none"
					stroke="#3b2a1c"
					strokeWidth="2"
				/>
				<path
					d="M32 18c4-8 10-10 12-8"
					fill="none"
					stroke="#3b2a1c"
					strokeWidth="2"
				/>
			</svg>
		);
	if (id === "birdhouse")
		return (
			<svg viewBox="0 0 64 64" aria-hidden="true" className="decor-art">
				<path d="M32 6 6 28h52Z" fill="#d4543a" />
				<rect x="14" y="28" width="36" height="26" rx="3" fill="#f3d7a4" />
				<circle cx="32" cy="40" r="6" fill="#5a2e1c" />
				<rect x="30" y="50" width="4" height="12" fill="#8a5a2b" />
				<ellipse cx="46" cy="22" rx="7" ry="5" fill="#4aa3e0" />
				<circle cx="50" cy="21" r="1.2" fill="#1d2a33" />
			</svg>
		);
	return (
		<svg viewBox="0 0 64 64" aria-hidden="true" className="decor-art">
			<ellipse cx="14" cy="42" rx="11" ry="7" fill="#c8b59a" />
			<ellipse cx="32" cy="34" rx="12" ry="7" fill="#d7c4a8" />
			<ellipse cx="50" cy="42" rx="11" ry="7" fill="#c8b59a" />
			<ellipse cx="32" cy="48" rx="10" ry="6" fill="#bba888" />
		</svg>
	);
}
