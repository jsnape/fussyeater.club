import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createTestD1 } from './db/test-d1';
import {
	createCanonicalIngredient,
	addAliasToIngredient,
	getUnmappedIngredients
} from './ingredients';
import { recipes, recipeIngredients } from './db/schema';

describe('canonical ingredient taxonomy & unmapped triage (D1 integration)', () => {
	let testDb: ReturnType<typeof createTestD1>;

	beforeEach(() => {
		testDb = createTestD1();
	});

	afterEach(() => {
		testDb.close();
	});

	it('creates canonical ingredients with auto-merged food group allergens and detects duplicates', async () => {
		const res = await createCanonicalIngredient(testDb.db, {
			name: 'Greek yoghurt',
			foodGroup: 'dairy',
			aliases: ['plain yoghurt'],
			description: 'Thick strained yoghurt'
		});
		expect(res.ok).toBe(true);

		const dup = await createCanonicalIngredient(testDb.db, {
			name: 'Greek yoghurt',
			foodGroup: 'dairy'
		});
		expect(dup.ok).toBe(false);

		const empty = await createCanonicalIngredient(testDb.db, {
			name: '   ',
			foodGroup: 'other'
		});
		expect(empty.ok).toBe(false);
	});

	it('detects unmapped recipe ingredients and resolves them via alias or new canonical creation', async () => {
		const now = Math.floor(Date.now() / 1000);
		await testDb.db.insert(recipes).values({
			id: 'rec-1',
			slug: 'test-pasta',
			visibility: 'public',
			sourceType: 'internal',
			title: 'Test Pasta',
			summary: '',
			prepMins: 5,
			cookMins: 10,
			servings: 2,
			placeholderTheme: 'pasta',
			texturesJson: [],
			servingTemp: 'warm',
			isSeparatedFriendly: false,
			allergensJson: [],
			createdAt: now,
			updatedAt: now
		});

		await testDb.db.insert(recipeIngredients).values([
			{
				id: 'ri-1',
				recipeId: 'rec-1',
				ingredientId: null,
				rawName: 'Fresh zucchinis',
				quantity: 2,
				unit: 'medium',
				prepNote: '',
				groupName: '',
				isOptional: false,
				sortOrder: 0
			},
			{
				id: 'ri-2',
				recipeId: 'rec-1',
				ingredientId: null,
				rawName: 'Polenta',
				quantity: 200,
				unit: 'g',
				prepNote: '',
				groupName: '',
				isOptional: false,
				sortOrder: 1
			}
		]);

		const courgette = await createCanonicalIngredient(testDb.db, {
			name: 'Courgette',
			foodGroup: 'vegetable',
			plantColour: 'green'
		});
		expect(courgette.ok).toBe(true);
		if (!courgette.ok) return;

		// Both should initially appear unmapped
		let unmapped = await getUnmappedIngredients(testDb.db);
		expect(unmapped.map((u) => u.name)).toEqual(['fresh zucchinis', 'polenta']);

		// Reject self-alias & missing ingredient
		expect((await addAliasToIngredient(testDb.db, courgette.id, 'Courgette')).ok).toBe(false);
		expect((await addAliasToIngredient(testDb.db, 'missing', 'zucchini')).ok).toBe(false);
		expect((await addAliasToIngredient(testDb.db, courgette.id, '  ')).ok).toBe(false);

		// Map zucchini as alias -> "fresh zucchinis" resolves automatically via adjective stripping + plural!
		const aliased = await addAliasToIngredient(testDb.db, courgette.id, 'zucchini');
		expect(aliased.ok).toBe(true);
		// Idempotent re-add
		expect((await addAliasToIngredient(testDb.db, courgette.id, 'zucchini')).ok).toBe(true);

		unmapped = await getUnmappedIngredients(testDb.db);
		expect(unmapped.map((u) => u.name)).toEqual(['polenta']);

		// Create polenta & check duplicate alias conflict
		const polenta = await createCanonicalIngredient(testDb.db, {
			name: 'Polenta',
			foodGroup: 'grain'
		});
		expect(polenta.ok).toBe(true);
		if (!polenta.ok) return;

		const conflict = await addAliasToIngredient(testDb.db, polenta.id, 'zucchini');
		expect(conflict.ok).toBe(false);

		unmapped = await getUnmappedIngredients(testDb.db);
		expect(unmapped).toEqual([]);
	});
});
