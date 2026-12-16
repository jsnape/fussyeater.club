import { describe, it, expect } from 'vitest';
import {
	STANDARD_ALLERGENS,
	normalizeAllergen,
	formatAllergenLabel,
	defaultAllergensForFoodGroup,
	mergeDefaultAllergens,
	isPlantFoodGroup,
	foodGroupToAisle
} from './allergens';

describe('allergens and food group defaults', () => {
	it('includes all 15 UK/EU standard allergens plus buckwheat', () => {
		expect(STANDARD_ALLERGENS).toHaveLength(15);
		expect(STANDARD_ALLERGENS).toContain('buckwheat');
		expect(STANDARD_ALLERGENS).toContain('celery');
		expect(STANDARD_ALLERGENS).toContain('lupin');
		expect(STANDARD_ALLERGENS).toContain('sulphites');
	});

	it('normalizes legacy allergen synonyms cleanly', () => {
		expect(normalizeAllergen('egg')).toBe('eggs');
		expect(normalizeAllergen('Soy')).toBe('soya');
		expect(normalizeAllergen('tree nuts')).toBe('tree-nuts');
		expect(normalizeAllergen('sulfites')).toBe('sulphites');
		expect(formatAllergenLabel('tree nuts')).toBe('Tree nuts');
		expect(formatAllergenLabel('kiwi')).toBe('Kiwi');
	});

	it('merges default allergens for food groups without dropping existing ones', () => {
		expect(defaultAllergensForFoodGroup('dairy')).toEqual(['dairy']);
		expect(defaultAllergensForFoodGroup('shellfish')).toEqual(['crustaceans']);
		expect(defaultAllergensForFoodGroup('vegetable')).toEqual([]);
		expect(mergeDefaultAllergens('nut', ['sesame'])).toEqual(['sesame', 'tree-nuts']);
		expect(mergeDefaultAllergens('dairy', ['dairy', 'egg'])).toEqual(['dairy', 'eggs']);
		expect(mergeDefaultAllergens('vegetable', ['celery'])).toEqual(['celery']);
	});

	it('identifies plant food groups and maps food groups to aisles', () => {
		expect(isPlantFoodGroup('vegetable')).toBe(true);
		expect(isPlantFoodGroup('legume')).toBe(true);
		expect(isPlantFoodGroup('dairy')).toBe(false);
		expect(foodGroupToAisle('fruit')).toBe('produce');
		expect(foodGroupToAisle('poultry')).toBe('meat_fish');
		expect(foodGroupToAisle('dairy')).toBe('dairy');
		expect(foodGroupToAisle('spice')).toBe('spices');
		expect(foodGroupToAisle('grain')).toBe('pantry');
		expect(foodGroupToAisle('other')).toBe('other');
	});
});
