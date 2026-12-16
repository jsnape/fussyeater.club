import { describe, it, expect } from 'vitest';
import { computePlantDiversity, type PlantCanonicalInput } from './plant-diversity';

const CANONICALS: PlantCanonicalInput[] = [
	{ id: 'c1', name: 'Carrot', slug: 'carrot', foodGroup: 'vegetable', plantColour: 'orange', aliasesJson: ['carrots'] },
	{ id: 'c2', name: 'Courgette', slug: 'courgette', foodGroup: 'vegetable', plantColour: 'green', aliasesJson: ['zucchini'] },
	{ id: 'c3', name: 'Tomato passata', slug: 'tomato-passata', foodGroup: 'vegetable', plantColour: 'red', aliasesJson: ['tomatoes'] },
	{ id: 'c4', name: 'Red split lentils', slug: 'red-lentils', foodGroup: 'legume', plantColour: 'orange', aliasesJson: [] },
	{ id: 'c5', name: 'Ripe bananas', slug: 'banana', foodGroup: 'fruit', plantColour: 'yellow', aliasesJson: ['banana'] },
	{ id: 'c6', name: 'Lean beef mince', slug: 'beef-mince', foodGroup: 'meat', plantColour: null, aliasesJson: [] },
	{ id: 'c7', name: 'Chestnut mushrooms', slug: 'mushrooms', foodGroup: 'vegetable', plantColour: 'white-brown', aliasesJson: ['mushrooms'] }
];

describe('computePlantDiversity', () => {
	it('counts unique plants across recipes, ignores non-plants, and computes rainbow colour buckets', () => {
		const res = computePlantDiversity(
			[
				{ ingredientId: 'c1', rawName: 'Carrots' },
				{ ingredientId: null, rawName: 'Fresh carrots' }, // duplicate via variant match
				{ ingredientId: null, rawName: 'Zucchini' }, // alias match
				{ ingredientId: 'c3', rawName: 'Smooth tomato passata' },
				{ ingredientId: 'c4', rawName: 'Red lentils' },
				{ ingredientId: 'c6', rawName: 'Lean beef mince' } // non-plant
			],
			CANONICALS
		);

		expect(res.uniquePlants).toBe(4);
		expect(res.percent).toBe(13);
		expect(res.plantNames).toEqual(['Carrot', 'Courgette', 'Red split lentils', 'Tomato passata']);
		expect(res.coloursHit).toBe(3); // red, orange (2), green
		expect(res.colourCounts.find((c) => c.colour === 'orange')?.count).toBe(2);
		expect(res.missingColours).toContain('yellow');
		expect(res.missingColours).toContain('blue / purple');
	});

	it('returns zeroes cleanly when no plants are planned', () => {
		const res = computePlantDiversity([{ ingredientId: 'c6', rawName: 'Beef' }], CANONICALS);
		expect(res.uniquePlants).toBe(0);
		expect(res.coloursHit).toBe(0);
		expect(res.missingColours).toHaveLength(6);
	});
});
