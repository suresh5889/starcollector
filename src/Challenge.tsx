import { useState } from "react";
import type { Adventure } from "./game";
import { Art, Icon, Picture, Plant, Sparkles } from "./Pictures";
import { bank, type Question } from "./questions";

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
	answer: (value: string) => void;
	advance: () => void;
};
export function Challenge({
	adventure,
	star,
	wrong,
	rewarded,
	answer,
	advance,
}: Props) {
	const assignment = adventure.assignments[star - 1];
	const q = bank.get(assignment.questionId);
	if (!q) return null;
	const words = q.id === "P03";
	const text = words || q.id === "P04" || q.category === "counting";
	return (
		<div className="puzzle">
			{rewarded ? (
				<div className="prize">
					<Sparkles />
					<div className="reward">
						<Art name="star" />
						<Plant star={rewarded} />
					</div>
					<h2 tabIndex={-1}>Wonderful!</h2>
					<button type="button" className="primary" onClick={advance}>
						Continue <Icon name="next" />
					</button>
				</div>
			) : (
				<>
					<div className="cream question">
						<h2 tabIndex={-1}>{q.prompt}</h2>
						<Stimulus q={q} />
					</div>
					<div className={`choices ${words ? "words" : ""}`}>
						{assignment.optionOrder.map((option) => (
							<button
								key={option}
								type="button"
								className={`answer ${wrong === option ? "retry" : ""}`}
								aria-label={option}
								onClick={() => answer(option)}
							>
								{text ? option : <Picture label={option} />}
							</button>
						))}
					</div>
					<div role="status" aria-live="polite" className="feedback">
						{wrong && (
							<div className="hint">
								<Art name="heart" />{" "}
								<span>
									<b>Good try!</b> {q.hint}
								</span>
							</div>
						)}
					</div>
				</>
			)}
		</div>
	);
}
