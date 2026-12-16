export const STANDARD_ALLERGENS = [
	'celery',
	'gluten',
	'crustaceans',
	'eggs',
	'fish',
	'lupin',
	'dairy',
	'molluscs',
	'mustard',
	'tree-nuts',
	'peanuts',
	'sesame',
	'soya',
	'sulphites',
	'buckwheat'
] as const;

export type StandardAllergen = (typeof STANDARD_ALLERGENS)[number];

export const STANDARD_ALLERGEN_OPTIONS: ReadonlyArray<{
	value: StandardAllergen;
	label: string;
}> = [
	{ value: 'dairy', label: 'Dairy' },
	{ value: 'gluten', label: 'Gluten' },
	{ value: 'eggs', label: 'Eggs' },
	{ value: 'peanuts', label: 'Peanuts' },
	{ value: 'tree-nuts', label: 'Tree nuts' },
	{ value: 'soya', label: 'Soya' },
	{ value: 'fish', label: 'Fish' },
	{ value: 'crustaceans', label: 'Crustaceans' },
	{ value: 'molluscs', label: 'Molluscs' },
	{ value: 'sesame', label: 'Sesame' },
	{ value: 'celery', label: 'Celery' },
	{ value: 'mustard', label: 'Mustard' },
	{ value: 'lupin', label: 'Lupin' },
	{ value: 'sulphites', label: 'Sulphites' },
	{ value: 'buckwheat', label: 'Buckwheat' }
];

export const ALLERGY_SEVERITIES = ['severe', 'moderate', 'mild'] as const;
export type AllergySeverity = (typeof ALLERGY_SEVERITIES)[number];

export const ALLERGY_SEVERITY_LABELS: Record<AllergySeverity, string> = {
	severe: 'Severe',
	moderate: 'Moderate',
	mild: 'Mild'
};

const ALLERGEN_SYNONYMS: Record<string, StandardAllergen> = {
	egg: 'eggs',
	eggs: 'eggs',
	soy: 'soya',
	soya: 'soya',
	'tree nut': 'tree-nuts',
	'tree nuts': 'tree-nuts',
	'tree-nuts': 'tree-nuts',
	peanut: 'peanuts',
	peanuts: 'peanuts',
	milk: 'dairy',
	dairy: 'dairy',
	wheat: 'gluten',
	gluten: 'gluten',
	sulfites: 'sulphites',
	sulphites: 'sulphites',
	shellfish: 'crustaceans'
};

export function normalizeAllergen(raw: string): string {
	const cleaned = raw.trim().toLowerCase();
	return ALLERGEN_SYNONYMS[cleaned] ?? cleaned;
}

export function formatAllergenLabel(raw: string): string {
	const norm = normalizeAllergen(raw);
	const found = STANDARD_ALLERGEN_OPTIONS.find((o) => o.value === norm);
	if (found) return found.label;
	return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export const FOOD_GROUPS = [
	'dairy',
	'meat',
	'poultry',
	'fish',
	'shellfish',
	'grain',
	'fruit',
	'vegetable',
	'herb',
	'spice',
	'legume',
	'nut',
	'seed',
	'oil',
	'condiment',
	'sweetener',
	'other'
] as const;

export type FoodGroup = (typeof FOOD_GROUPS)[number];

export const FOOD_GROUP_LABELS: Record<FoodGroup, string> = {
	fruit: 'Fruit',
	vegetable: 'Vegetable',
	herb: 'Herb',
	dairy: 'Dairy',
	meat: 'Meat',
	poultry: 'Poultry',
	fish: 'Fish',
	shellfish: 'Shellfish',
	grain: 'Grain & bread',
	legume: 'Legume',
	nut: 'Nut',
	seed: 'Seed',
	oil: 'Oil',
	condiment: 'Condiment',
	spice: 'Spice',
	sweetener: 'Sweetener',
	other: 'Other'
};

export const PLANT_FOOD_GROUPS: ReadonlySet<string> = new Set([
	'fruit',
	'vegetable',
	'herb',
	'legume'
]);

export const PLANT_COLOURS = [
	'red',
	'orange',
	'yellow',
	'green',
	'blue-purple',
	'white-brown',
	'multicolour'
] as const;

export type PlantColour = (typeof PLANT_COLOURS)[number];

export const PLANT_COLOUR_LABELS: Record<PlantColour, string> = {
	red: 'Red',
	orange: 'Orange',
	yellow: 'Yellow',
	green: 'Green',
	'blue-purple': 'Blue / purple',
	'white-brown': 'White / brown',
	multicolour: 'Multicolour'
};

const FOOD_GROUP_ALLERGENS: Readonly<Record<string, readonly StandardAllergen[]>> = {
	dairy: ['dairy'],
	fish: ['fish'],
	shellfish: ['crustaceans'],
	nut: ['tree-nuts']
};

export function defaultAllergensForFoodGroup(foodGroup: string): readonly StandardAllergen[] {
	return FOOD_GROUP_ALLERGENS[foodGroup] ?? [];
}

export function mergeDefaultAllergens(foodGroup: string, current: readonly string[]): string[] {
	const defaults = defaultAllergensForFoodGroup(foodGroup);
	if (defaults.length === 0) return current.map(normalizeAllergen);
	return Array.from(new Set([...current.map(normalizeAllergen), ...defaults]));
}

export function isPlantFoodGroup(group: string): boolean {
	return PLANT_FOOD_GROUPS.has(group);
}

export function foodGroupToAisle(
	group: FoodGroup
): 'produce' | 'dairy' | 'meat_fish' | 'pantry' | 'bakery' | 'frozen' | 'spices' | 'other' {
	switch (group) {
		case 'fruit':
		case 'vegetable':
		case 'herb':
			return 'produce';
		case 'dairy':
			return 'dairy';
		case 'meat':
		case 'poultry':
		case 'fish':
		case 'shellfish':
			return 'meat_fish';
		case 'spice':
			return 'spices';
		case 'grain':
		case 'legume':
		case 'nut':
		case 'seed':
		case 'oil':
		case 'condiment':
		case 'sweetener':
			return 'pantry';
		default:
			return 'other';
	}
}
