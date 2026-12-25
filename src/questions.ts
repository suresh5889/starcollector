export const categories = ["colour", "shape", "counting", "pattern"] as const;
export type Question = {
	id: string;
	category: (typeof categories)[number];
	prompt: string;
	options: [string, string, string];
	correct: string;
	hint: string;
	items?: string[];
};

// Each option's stable, unique label within its question is also its ID.
export const questions: Question[] = [
	{
		id: "C01",
		category: "colour",
		prompt: "Which flower is red?",
		options: ["Red flower", "Blue flower", "Yellow flower"],
		correct: "Red flower",
		hint: "Think of a red apple.",
	},
	{
		id: "C02",
		category: "colour",
		prompt: "Which butterfly is blue?",
		options: ["Green butterfly", "Blue butterfly", "Pink butterfly"],
		correct: "Blue butterfly",
		hint: "Look for the colour of the sky.",
	},
	{
		id: "C03",
		category: "colour",
		prompt: "Which leaf is green?",
		options: ["Yellow leaf", "Red leaf", "Green leaf"],
		correct: "Green leaf",
		hint: "Think of fresh grass.",
	},
	{
		id: "C04",
		category: "colour",
		prompt: "Which sun is yellow?",
		options: ["Yellow sun", "Pink sun", "Blue sun"],
		correct: "Yellow sun",
		hint: "Think of a bright lemon.",
	},
	{
		id: "S01",
		category: "shape",
		prompt: "Which shape is a circle?",
		options: ["Triangle", "Circle", "Square"],
		correct: "Circle",
		hint: "It is round, like a wheel.",
	},
	{
		id: "S02",
		category: "shape",
		prompt: "Which shape has three sides?",
		options: ["Square", "Circle", "Triangle"],
		correct: "Triangle",
		hint: "Count the sides.",
	},
	{
		id: "S03",
		category: "shape",
		prompt: "Which shape has four equal sides?",
		options: ["Square", "Triangle", "Circle"],
		correct: "Square",
		hint: "It looks like a little box.",
	},
	{
		id: "N01",
		category: "counting",
		prompt: "How many apples?",
		items: ["Apple", "Apple", "Apple"],
		options: ["2", "3", "4"],
		correct: "3",
		hint: "Count each apple once.",
	},
	{
		id: "N02",
		category: "counting",
		prompt: "How many butterflies?",
		items: [
			"Blue butterfly",
			"Pink butterfly",
			"Green butterfly",
			"Pink butterfly",
			"Blue butterfly",
		],
		options: ["5", "7", "4"],
		correct: "5",
		hint: "Tap and count them one by one.",
	},
	{
		id: "N03",
		category: "counting",
		prompt: "How many flowers?",
		items: ["Red flower", "Yellow flower"],
		options: ["3", "1", "2"],
		correct: "2",
		hint: "Count from left to right.",
	},
	{
		id: "N04",
		category: "counting",
		prompt: "2 apples + 1 apple = ?",
		items: ["Apple", "Apple", "+", "Apple"],
		options: ["2", "3", "4"],
		correct: "3",
		hint: "Count all the apples together.",
	},
	{
		id: "P01",
		category: "pattern",
		prompt: "What comes next?",
		items: ["Star", "Moon", "Star", "Moon", "?"],
		options: ["Moon", "Heart", "Star"],
		correct: "Star",
		hint: "The two pictures repeat.",
	},
	{
		id: "P02",
		category: "pattern",
		prompt: "What comes next?",
		items: ["Red", "Blue", "Red", "Blue", "?"],
		options: ["Red", "Yellow", "Blue"],
		correct: "Red",
		hint: "Look at the first two colours.",
	},
	{
		id: "P03",
		category: "pattern",
		prompt: "Which word begins with A?",
		options: ["Ball", "Apple", "Cat"],
		correct: "Apple",
		hint: "Say the first sound of each word.",
	},
	{
		id: "P04",
		category: "pattern",
		prompt: "Which letter comes after B?",
		options: ["A", "D", "C"],
		correct: "C",
		hint: "Say A, B, then one more letter.",
	},
];

export const bank = new Map(questions.map((q) => [q.id, q]));
