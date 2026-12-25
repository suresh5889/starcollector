export const playerNameKey = "star-collector:player-name";
export const maxPlayerName = 16;

export function cleanPlayerName(raw: string): string {
	return raw.replace(/\s+/g, " ").trim().slice(0, maxPlayerName);
}

export function possessive(name: string): string {
	return /s$/i.test(name) ? `${name}'` : `${name}'s`;
}

export function readPlayerName(): string {
	try {
		return cleanPlayerName(sessionStorage.getItem(playerNameKey) ?? "");
	} catch {
		return "";
	}
}

export function writePlayerName(name: string): void {
	try {
		sessionStorage.setItem(playerNameKey, name);
	} catch {
		// The in-memory name still works for this visit.
	}
}
