export const readAloudKey = "nila-star-collector:read-aloud";

let speakGeneration = 0;

export function readReadAloud(): boolean {
	try {
		return localStorage.getItem(readAloudKey) === "true";
	} catch {
		return false;
	}
}

export function writeReadAloud(on: boolean) {
	try {
		localStorage.setItem(readAloudKey, String(on));
	} catch {
		// The in-memory preference still works for this visit.
	}
}

export function stopSpeaking() {
	speakGeneration += 1;
	try {
		window.speechSynthesis?.cancel();
	} catch {
		// Speech may be unavailable in restricted file viewers.
	}
}

export function speakLines(lines: string[]) {
	try {
		const synth = window.speechSynthesis;
		const spoken = lines.map((line) => line.trim()).filter(Boolean);
		if (!synth || spoken.length === 0) return;
		stopSpeaking();
		const generation = speakGeneration;
		// Some browsers drop a speak() that follows cancel() in the same turn.
		window.setTimeout(() => {
			if (generation !== speakGeneration) return;
			for (const line of spoken) {
				const utterance = new SpeechSynthesisUtterance(line);
				utterance.lang = "en-US";
				utterance.rate = 0.92;
				try {
					synth.speak(utterance);
				} catch {
					// Speech may be unavailable in restricted file viewers.
				}
			}
		}, 40);
	} catch {
		// Speech may be unavailable in restricted file viewers.
	}
}

export function speakQuestion(text: string) {
	speakLines([text]);
}
