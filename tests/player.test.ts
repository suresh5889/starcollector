import { expect, test } from "vitest";
import {
	characterForGender,
	cleanPlayerName,
	isGender,
	maxPlayerName,
	possessive,
} from "../src/player";

test("player names are trimmed, shortened and never default to Nila", () => {
	expect(cleanPlayerName("  Maya  ")).toBe("Maya");
	expect(cleanPlayerName("A   B")).toBe("A B");
	expect(cleanPlayerName("")).toBe("");
	expect(cleanPlayerName("   ")).toBe("");
	expect(cleanPlayerName("x".repeat(maxPlayerName + 4))).toHaveLength(
		maxPlayerName,
	);
	expect(cleanPlayerName("Nila")).toBe("Nila");
	expect(possessive("Maya")).toBe("Maya's");
	expect(possessive("James")).toBe("James'");
});

test("gender maps to the matching explorer", () => {
	expect(isGender("girl")).toBe(true);
	expect(isGender("boy")).toBe(true);
	expect(isGender("nila")).toBe(false);
	expect(characterForGender("girl")).toBe("nila");
	expect(characterForGender("boy")).toBe("rio");
});
