import {
	useCallback,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { type State, stars } from "./game";
import { GardenAudio, muteKey } from "./sound";

function readMuted() {
	try {
		return localStorage.getItem(muteKey) === "true";
	} catch {
		return false;
	}
}

export function useSound(state: State) {
	const [muted, setMuted] = useState(readMuted);
	const player = useRef<GardenAudio | null>(null);
	const previous = useRef(state);

	const activate = useCallback(() => {
		if (document.hidden) return;
		try {
			player.current ??= new GardenAudio();
			player.current.resume();
			player.current.tap();
		} catch {
			// Web Audio may be unavailable in restricted file viewers.
		}
	}, []);

	useEffect(() => {
		// The browser synthesizes a single click for mouse, touch, Enter or
		// Space. Listen before a handler can remove the button from the DOM.
		function press(event: MouseEvent) {
			if (
				!muted &&
				event.target instanceof Element &&
				event.target.closest("button:enabled:not(.sound)")
			)
				activate();
		}
		function visibility() {
			if (document.hidden) player.current?.pause();
			else if (!muted) player.current?.resume();
		}
		document.addEventListener("click", press, true);
		document.addEventListener("visibilitychange", visibility);
		return () => {
			document.removeEventListener("click", press, true);
			document.removeEventListener("visibilitychange", visibility);
		};
	}, [activate, muted]);

	useEffect(() => () => player.current?.dispose(), []);

	// Only committed game transitions make sounds. A rejected duplicate
	// answer, a restored save or returning from My Garden is not a victory.
	useLayoutEffect(() => {
		const from = previous.current;
		previous.current = state;
		const audio = player.current;
		if (!audio || muted || document.hidden || from === state) return;
		if (state.rewarded) audio.play("star");
		else if (state.wrong || state.missed) audio.play("tryAgain");
		else if (
			state.screen === "complete" &&
			(from.rewarded === stars.length || Boolean(from.missed))
		)
			audio.play("finish");
		else if (
			state.screen === "garden" &&
			state.save.adventure?.assignments !== from.save.adventure?.assignments
		)
			audio.play("start");
	}, [muted, state]);

	function toggle() {
		if (muted) activate();
		else player.current?.pause();
		setMuted(!muted);
		try {
			localStorage.setItem(muteKey, String(!muted));
		} catch {
			// The in-memory preference still works for this visit.
		}
	}

	return (
		<button
			type="button"
			className="round sound"
			aria-label="Mute sound"
			aria-pressed={muted}
			title={muted ? "Turn sound on" : "Mute sound"}
			onClick={toggle}
		>
			<svg
				aria-hidden="true"
				className="icon"
				viewBox="0 0 24 24"
				fill="currentColor"
			>
				<path d="M2 9Q2 8 3 8H6L11 3.8Q12 3 12 4.5V19.5Q12 21 11 20.2L6 16H3Q2 16 2 15Z" />
				<path
					d={
						muted
							? "M16 9L22 15M16 15L22 9"
							: "M16 8Q20 12 16 16M19 5Q26 12 19 19"
					}
					fill="none"
					stroke="currentColor"
					strokeWidth="2.4"
					strokeLinecap="round"
				/>
			</svg>
		</button>
	);
}
