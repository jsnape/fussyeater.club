import { isPlantFoodGroup, type FoodGroup, type PlantColour } from './allergens';
import { findCanonicalIngredient } from './plural-variants';

export const PLANT_WEEKLY_GOAL = 30;

export const RAINBOW_BUCKETS = [
	{ key: 'red', label: 'Red', bg: '#B9545E', soft: '#F8E6E8', text: '#7C2932' },
	{ key: 'orange', label: 'Orange', bg: '#C97B4B', soft: '#F9ECE4', text: '#7E4520' },
	{ key: 'yellow', label: 'Yellow', bg: '#C6A94A', soft: '#FAF5DF', text: '#6A5816' },
	{ key: 'green', label: 'Green', bg: '#46735F', soft: '#E5F2EC', text: '#1E523D' },
	{ key: 'blue-purple', label: 'Blue / purple', bg: '#6C6492', soft: '#EEEBF6', text: '#3F3766' },
	{ key: 'white-brown', label: 'White / brown', bg: '#8C7A6B', soft: '#F2EEEA', text: '#4E4137' }
] as const;

export interface PlantCanonicalInput {
	id: string;
	name: string;
	slug: string;
	foodGroup: FoodGroup;
	plantColour: PlantColour | null;
	aliasesJson?: string[] | null;
}

export interface PlannedIngredientRef {
	ingredientId: string | null;
	rawName: string;
}

export interface PlantColourStat {
	colour: string;
	label: string;
	count: number;
	plants: string[];
	bg: string;
	soft: string;
	text: string;
}

export interface PlantDiversitySummary {
	uniquePlants: number;
	goal: number;
	percent: number;
	plantNames: string[];
	colourCounts: PlantColourStat[];
	coloursHit: number;
	missingColours: string[];
}

export function computePlantDiversity(
	plannedIngredients: readonly PlannedIngredientRef[],
	canonicals: readonly PlantCanonicalInput[]
): PlantDiversitySummary {
	const byId = new Map(canonicals.map((c) => [c.id, c]));
	const matchedById = new Map<string, PlantCanonicalInput>();

	for (const ref of plannedIngredients) {
		const matched =
			(ref.ingredientId ? byId.get(ref.ingredientId) : undefined) ??
			findCanonicalIngredient(ref.rawName, canonicals);

		if (matched && isPlantFoodGroup(matched.foodGroup)) {
			matchedById.set(matched.id, matched);
		}
	}

	const plantNames = [...matchedById.values()].map((p) => p.name).sort((a, b) => a.localeCompare(b));

	const colourPlants = new Map<string, string[]>();
	for (const plant of matchedById.values()) {
		if (!plant.plantColour) continue;
		const key = plant.plantColour;
		const list = colourPlants.get(key) ?? [];
		list.push(plant.name);
		colourPlants.set(key, list);
	}

	const colourCounts: PlantColourStat[] = RAINBOW_BUCKETS.map((bucket) => {
		const plants = (colourPlants.get(bucket.key) ?? []).sort((a, b) => a.localeCompare(b));
		return {
			colour: bucket.key,
			label: bucket.label,
			count: plants.length,
			plants,
			bg: bucket.bg,
			soft: bucket.soft,
			text: bucket.text
		};
	});

	const coloursHit = colourCounts.filter((c) => c.count > 0).length;
	const missingColours = colourCounts.filter((c) => c.count === 0).map((c) => c.label.toLowerCase());
	const uniquePlants = matchedById.size;

	return {
		uniquePlants,
		goal: PLANT_WEEKLY_GOAL,
		percent: Math.min(100, Math.round((uniquePlants / PLANT_WEEKLY_GOAL) * 100)),
		plantNames,
		colourCounts,
		coloursHit,
		missingColours
	};
}
