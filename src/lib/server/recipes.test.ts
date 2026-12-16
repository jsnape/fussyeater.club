import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createTestD1 } from './db/test-d1';
import type { Database } from './db';
import {
	users,
	households,
	ingredients,
	tags,
	eaterProfiles,
	eaterPreferences,
	householdRecipeNotes
} from './db/schema';
import {
	createRecipe,
	updateRecipe,
	listVisibleRecipes,
	getVisibleRecipeBySlug,
	loadHouseholdEaters
} from './recipes';

describe('recipes service (in-memory D1)', () => {
	let testDb: ReturnType<typeof createTestD1>;
	let db: Database;

	beforeEach(async () => {
		testDb = createTestD1();
		db = testDb.db;
		const now = Math.floor(Date.now() / 1000);

		await db.insert(users).values({
			id: 'u1',
			email: 'chef@example.com',
			name: 'Chef',
			passwordHash: 'hash',
			role: 'user',
			createdAt: now
		});

		await db.insert(households).values([
			{ id: 'hh1', name: 'Home One', slug: 'home-one', createdBy: 'u1', createdAt: now },
			{ id: 'hh2', name: 'Home Two', slug: 'home-two', createdBy: 'u1', createdAt: now }
		]);

		await db.insert(ingredients).values([
			{
				id: 'ing-cheddar',
				slug: 'cheddar-cheese',
				name: 'Cheddar cheese',
				aisleCategory: 'dairy',
				foodGroup: 'dairy',
				plantColour: null,
				aliasesJson: ['mild cheddar'],
				description: '',
				allergensJson: ['dairy'],
				isVerified: true,
				createdAt: now
			},
			{
				id: 'ing-carrot',
				slug: 'carrot',
				name: 'Carrot',
				aisleCategory: 'produce',
				foodGroup: 'vegetable',
				plantColour: 'orange',
				aliasesJson: ['carrots'],
				description: '',
				allergensJson: [],
				isVerified: true,
				createdAt: now
			}
		]);

		await db.insert(tags).values([
			{ id: 't1', slug: 'dinner', label: 'Weeknight Dinner', category: 'meal' },
			{ id: 't2', slug: 'smooth', label: 'Smooth', category: 'sensory' }
		]);
	});

	afterEach(() => {
		testDb.close();
	});

	it('creates, hydrates, updates, and enforces visibility for recipes with groups & cookbook refs', async () => {
		const created = await createRecipe(db, 'hh1', 'u1', {
			title: 'Velvet Carrot Pasta',
			summary: 'Smooth and gentle',
			visibility: 'household',
			sourceType: 'internal',
			sourceUrl: null,
			sourceReference: null,
			prepMins: 10,
			cookMins: 20,
			servings: 4,
			yieldText: '4 bowls',
			imageKey: null,
			placeholderTheme: 'pasta',
			textures: ['smooth'],
			servingTemp: 'warm',
			isSeparatedFriendly: true,
			allergens: [],
			tagSlugs: ['dinner', 'smooth'],
			ingredients: [
				{ rawName: 'Carrots', quantity: 2, unit: 'medium', prepNote: 'peeled', groupName: 'Sauce', isOptional: false },
				{ rawName: 'Mild cheddar', quantity: 80, unit: 'g', prepNote: 'grated', groupName: 'Topping', isOptional: true }
			],
			steps: [{ instruction: 'Boil carrots and blend.', fussyEaterTip: 'Blend extra smooth.' }]
		});

		expect(created.slug).toBe('velvet-carrot-pasta');

		// Visible to hh1, hidden from hh2 and guests
		const own = await getVisibleRecipeBySlug(db, created.slug, 'hh1');
		expect(own).not.toBeNull();
		expect(own?.yieldText).toBe('4 bowls');
		expect(own?.allergens).toContain('dairy'); // auto-derived from matched cheddar ingredient!
		expect(own?.ingredients[0].groupName).toBe('Sauce');
		expect(own?.ingredients[1].canonicalSlug).toBe('cheddar-cheese');
		expect(own?.tags).toHaveLength(2);

		expect(await getVisibleRecipeBySlug(db, created.slug, 'hh2')).toBeNull();
		expect(await getVisibleRecipeBySlug(db, created.slug, null)).toBeNull();

		// Update to public cookbook reference
		const updated = await updateRecipe(db, created.id, 'hh1', {
			title: 'Velvet Carrot Pasta Deluxe',
			summary: 'Now public',
			visibility: 'public',
			sourceType: 'external',
			sourceUrl: null,
			sourceReference: { bookTitle: 'Happy Plates', author: 'Sam', page: 'p. 12' },
			prepMins: 12,
			cookMins: 18,
			servings: 4,
			yieldText: 'Makes 4 bowls',
			imageKey: null,
			placeholderTheme: 'pasta',
			textures: ['smooth'],
			servingTemp: 'warm',
			isSeparatedFriendly: true,
			allergens: ['gluten'],
			tagSlugs: ['dinner'],
			ingredients: [
				{ rawName: 'Carrots', quantity: 3, unit: 'medium', prepNote: '', groupName: 'Main', isOptional: false }
			],
			steps: []
		});

		expect(updated).not.toBeNull();
		// Non-owner cannot update
		expect(
			await updateRecipe(db, created.id, 'hh2', {
				title: 'Hijack',
				summary: '',
				visibility: 'public',
				sourceType: 'internal',
				sourceUrl: null,
				prepMins: 5,
				cookMins: 5,
				servings: 2,
				imageKey: null,
				placeholderTheme: 'bowl',
				textures: [],
				servingTemp: 'warm',
				isSeparatedFriendly: false,
				allergens: [],
				tagSlugs: [],
				ingredients: [],
				steps: []
			})
		).toBeNull();

		const publicList = await listVisibleRecipes(db, null);
		expect(publicList).toHaveLength(1);
		expect(publicList[0].sourceReference?.bookTitle).toBe('Happy Plates');
		expect(publicList[0].yieldText).toBe('Makes 4 bowls');

		// Duplicate title generates unique suffixed slug, and household notes hydrate cleanly
		const dup = await createRecipe(db, 'hh1', 'u1', {
			title: 'Velvet Carrot Pasta Deluxe',
			summary: 'Duplicate title',
			visibility: 'household',
			sourceType: 'internal',
			sourceUrl: null,
			prepMins: 5,
			cookMins: 10,
			servings: 2,
			imageKey: 'recipes/pic.webp',
			placeholderTheme: 'pasta',
			textures: [],
			servingTemp: 'warm',
			isSeparatedFriendly: false,
			allergens: [],
			tagSlugs: [],
			ingredients: [
				{ rawName: 'Unmapped exotic spice', quantity: 1, unit: 'tsp', prepNote: '', isOptional: false }
			],
			steps: []
		});
		expect(dup.slug).toMatch(/^velvet-carrot-pasta-deluxe-/);

		await db.insert(householdRecipeNotes).values({
			householdId: 'hh1',
			recipeId: dup.id,
			isFavorite: true,
			eaterVerdictsJson: { e1: 'loved' },
			notes: 'Big hit!',
			updatedAt: Math.floor(Date.now() / 1000)
		});

		const hhList = await listVisibleRecipes(db, 'hh1');
		expect(hhList).toHaveLength(2);
		const withNote = hhList.find((r) => r.id === dup.id);
		expect(withNote?.imageUrl).toBe('/media/recipes/pic.webp');
		expect(withNote?.householdNote?.isFavorite).toBe(true);
		expect(withNote?.ingredients[0].aisleCategory).toBe('other');

		// Same title update preserves slug
		const sameTitle = await updateRecipe(db, dup.id, 'hh1', {
			title: 'Velvet Carrot Pasta Deluxe',
			summary: 'Updated summary',
			visibility: 'household',
			sourceType: 'internal',
			sourceUrl: null,
			prepMins: 5,
			cookMins: 10,
			servings: 2,
			imageKey: null,
			placeholderTheme: 'pasta',
			textures: [],
			servingTemp: 'warm',
			isSeparatedFriendly: false,
			allergens: [],
			tagSlugs: [],
			ingredients: [],
			steps: [{ instruction: 'Stir well.', fussyEaterTip: null }]
		});
		expect(sameTitle?.slug).toBe(dup.slug);
		expect(await getVisibleRecipeBySlug(db, 'does-not-exist', 'hh1')).toBeNull();
	});

	it('loads household eater profiles with severity and canonical ingredient slugs', async () => {
		const now = Math.floor(Date.now() / 1000);
		expect(await loadHouseholdEaters(db, null)).toEqual([]);
		expect(await loadHouseholdEaters(db, 'hh1')).toEqual([]);

		await db.insert(eaterProfiles).values({
			id: 'e1',
			householdId: 'hh1',
			name: 'Leo',
			avatarEmoji: 'L',
			avatarColor: '#456482',
			notes: '',
			sortOrder: 0,
			createdAt: now
		});
		await db.insert(eaterPreferences).values({
			id: 'p1',
			eaterProfileId: 'e1',
			kind: 'allergy',
			value: 'dairy',
			ingredientId: 'ing-cheddar',
			severity: 'hard',
			allergySeverity: 'severe',
			note: 'EpiPen',
			createdAt: now
		});

		const eaters = await loadHouseholdEaters(db, 'hh1');
		expect(eaters).toHaveLength(1);
		expect(eaters[0].preferences[0].allergySeverity).toBe('severe');
		expect(eaters[0].preferences[0].ingredientSlug).toBe('cheddar-cheese');
	});
});
