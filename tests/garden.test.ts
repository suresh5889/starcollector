import { expect, test } from "vitest";
import { gardenBloomCount, gardenSlots } from "../src/Pictures";

test("more stars bloom more garden flowers, from none to a full bed", () => {
	expect(gardenBloomCount(0)).toBe(0);
	expect(gardenBloomCount(1)).toBe(3);
	expect(gardenBloomCount(2)).toBe(6);
	expect(gardenBloomCount(3)).toBe(9);
	expect(gardenBloomCount(4)).toBe(12);
	expect(gardenBloomCount(5)).toBe(gardenSlots);
	expect(gardenBloomCount(9)).toBe(gardenSlots);
});
