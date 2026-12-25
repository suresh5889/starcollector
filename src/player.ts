export const playerNameKey = "star-collector:player-name";
export const playerGenderKey = "star-collector:player-gender";
export const maxPlayerName = 16;
export const genders = ["girl", "boy"] as const;
export type Gender = (typeof genders)[number];

export function cleanPlayerName(raw: string): string {
	return raw.replace(/\s+/g, " ").trim().slice(0, maxPlayerName);
}

export function possessive(name: string): string {
	return /s$/i.test(name) ? `${name}'` : `${name}'s`;
}

export function isGender(value: string | null): value is Gender {
	return value === "girl" || value === "boy";
}

export function characterForGender(gender: Gender): "nila" | "rio" {
	return gender === "boy" ? "rio" : "nila";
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

export function readPlayerGender(): Gender | "" {
	try {
		const value = sessionStorage.getItem(playerGenderKey);
		return isGender(value) ? value : "";
	} catch {
		return "";
	}
}

export function writePlayerGender(gender: Gender): void {
	try {
		sessionStorage.setItem(playerGenderKey, gender);
	} catch {
		// The in-memory gender still works for this visit.
	}
}
