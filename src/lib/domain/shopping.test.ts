import { describe, it, expect } from 'vitest';
import { aggregatePlannedIngredients, isDislikeFlag } from './shopping';

describe('aggregatePlannedIngredients', () => {
	it('merges matching canonical ingredients across recipes and normalizes grams to kg', () => {
		const merged = aggregatePlannedIngredients([
			{
				recipeId: 'r1',
				recipeTitle: 'Bolognese',
				recipeServings: 4,
				plannedServings: 4,
				ingredientId: 'ing-beef',
				rawName: 'Lean beef mince',
				canonicalName: 'Lean beef mince',
				quantity: 600,
				unit: 'g',
				aisleCategory: 'meat_fish',
				allergens: [],
				isOptional: false
			},
			{
				recipeId: 'r2',
				recipeTitle: 'Taco Board',
				recipeServings: 4,
				plannedServings: 6,
				ingredientId: 'ing-beef',
				rawName: 'Mild spiced beef mince',
				canonicalName: 'Lean beef mince',
				quantity: 400,
				unit: 'g',
				aisleCategory: 'meat_fish',
				allergens: [],
				isOptional: false
			}
		]);

		expect(merged).toHaveLength(1);
		expect(merged[0].quantity).toBe(1.2);
		expect(merged[0].unit).toBe('kg');
		expect(merged[0].sourceRecipeIds).toEqual(['r1', 'r2']);
	});

	it('attaches household allergy callout flags and sorts by supermarket aisle', () => {
		const merged = aggregatePlannedIngredients(
			[
				{
					recipeId: 'r1',
					recipeTitle: 'Pasta Bake',
					recipeServings: 4,
					plannedServings: 4,
					ingredientId: 'ing-cheddar',
					rawName: 'Mild cheddar',
					canonicalName: 'Cheddar cheese',
					quantity: 200,
					unit: 'g',
					aisleCategory: 'dairy',
					allergens: ['dairy'],
					isOptional: false
				},
				{
					recipeId: 'r2',
					recipeTitle: 'Soup',
					recipeServings: 4,
					plannedServings: 4,
					ingredientId: 'ing-carrot',
					rawName: 'Carrots',
					canonicalName: 'Carrot',
					quantity: 4,
					unit: 'medium',
					aisleCategory: 'produce',
					allergens: [],
					isOptional: false
				}
			],
			[{ eaterName: 'Leo (6)', allergen: 'dairy' }]
		);

		expect(merged[0].aisleCategory).toBe('produce');
		expect(merged[1].aisleCategory).toBe('dairy');
		expect(merged[1].allergenFlags).toEqual(['Dairy — Leo']);
	});

	it('normalizes litres, spoons, null quantities, allergy severity, and household dislikes', () => {
		const merged = aggregatePlannedIngredients(
			[
				{
					recipeId: 'r1',
					recipeTitle: 'Milkshake',
					recipeServings: 2,
					plannedServings: 4,
					ingredientId: 'ing-milk',
					canonicalSlug: 'milk',
					rawName: 'Milk',
					canonicalName: 'Whole Milk',
					quantity: 600,
					unit: 'ml',
					aisleCategory: 'dairy',
					allergens: ['milk'],
					isOptional: false
				},
				{
					recipeId: 'r2',
					recipeTitle: 'Sauté',
					recipeServings: 4,
					plannedServings: 4,
					ingredientId: 'ing-mush',
					canonicalSlug: 'mushrooms',
					rawName: 'Chestnut mushrooms',
					canonicalName: 'Chestnut mushrooms',
					quantity: null,
					unit: '',
					aisleCategory: 'produce',
					allergens: [],
					isOptional: false
				},
				{
					recipeId: 'r3',
					recipeTitle: 'Oil',
					recipeServings: 4,
					plannedServings: 4,
					ingredientId: null,
					rawName: 'Olive oil',
					canonicalName: null,
					quantity: 2,
					unit: 'tablespoons',
					aisleCategory: 'pantry',
					allergens: [],
					isOptional: false
				},
				{
					recipeId: 'r4',
					recipeTitle: 'Spice',
					recipeServings: 4,
					plannedServings: 4,
					ingredientId: null,
					rawName: 'Paprika',
					canonicalName: null,
					quantity: 1,
					unit: 'teaspoon',
					aisleCategory: 'spices',
					allergens: [],
					isOptional: false
				}
			],
			[{ eaterName: 'Leo (6)', allergen: 'dairy', severity: 'severe' }],
			[{ eaterName: 'Mia (4)', value: 'mushrooms', ingredientSlug: 'mushrooms' }]
		);

		const milk = merged.find((m) => m.label === 'Whole Milk');
		expect(milk?.quantity).toBe(1.2);
		expect(milk?.unit).toBe('l');
		expect(milk?.allergenFlags).toEqual(['Dairy — Leo (severe)']);
		expect(isDislikeFlag(milk!.allergenFlags[0])).toBe(false);

		const mush = merged.find((m) => m.label === 'Chestnut mushrooms');
		expect(mush?.allergenFlags).toEqual(['Dislike: Mia']);
		expect(isDislikeFlag(mush!.allergenFlags[0])).toBe(true);

		const oil = merged.find((m) => m.label === 'Olive oil');
		expect(oil?.unit).toBe('tbsp');
		const spice = merged.find((m) => m.label === 'Paprika');
		expect(spice?.unit).toBe('tsp');
	});
});
