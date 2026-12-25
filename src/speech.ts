export const readAloudKey = "nila-star-collector:read-aloud";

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
	try {
		window.speechSynthesis?.cancel();
	} catch {
		// Speech may be unavailable in restricted file viewers.
	}
}

export function speakQuestion(text: string) {
	try {
		const synth = window.speechSynthesis;
		if (!synth || !text) return;
		synth.cancel();
		const utterance = new SpeechSynthesisUtterance(text);
		utterance.lang = "en-US";
		utterance.rate = 0.92;
		// Some browsers drop a speak() that follows cancel() in the same turn.
		window.setTimeout(() => {
			try {
				synth.speak(utterance);
			} catch {
				// Speech may be unavailable in restricted file viewers.
			}
		}, 40);
	} catch {
		// Speech may be unavailable in restricted file viewers.
	}
}
