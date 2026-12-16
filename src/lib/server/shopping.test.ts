import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { eq } from 'drizzle-orm';
import { createTestD1 } from './db/test-d1';
import {
	users,
	households,
	ingredients,
	eaterProfiles,
	eaterPreferences,
	mealPlanEntries,
	shoppingListItems
} from './db/schema';
import { createRecipe } from './recipes';
import {
	getOrCreateActiveShoppingList,
	loadHouseholdAllergies,
	loadHouseholdShoppingAlerts,
	generateShoppingListFromEntries,
	addRecipeToActiveShoppingList
} from './shopping';

describe('shopping service (in-memory D1)', () => {
	let testDb: ReturnType<typeof createTestD1>;

	beforeEach(async () => {
		testDb = createTestD1();
		const now = Math.floor(Date.now() / 1000);
		await testDb.db.insert(users).values({
			id: 'u1',
			email: 'shop@example.com',
			name: 'Shopper',
			passwordHash: 'hash',
			role: 'user',
			createdAt: now
		});
		await testDb.db.insert(households).values({
			id: 'hh1',
			name: 'Test Home',
			slug: 'test-home',
			createdBy: 'u1',
			createdAt: now
		});
		await testDb.db.insert(ingredients).values([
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
				id: 'ing-mush',
				slug: 'mushrooms',
				name: 'Chestnut mushrooms',
				aisleCategory: 'produce',
				foodGroup: 'vegetable',
				plantColour: 'white-brown',
				aliasesJson: ['mushrooms'],
				description: '',
				allergensJson: [],
				isVerified: true,
				createdAt: now
			}
		]);
		await testDb.db.insert(eaterProfiles).values([
			{
				id: 'e1',
				householdId: 'hh1',
				name: 'Leo (6)',
				avatarEmoji: 'L',
				avatarColor: '#456482',
				notes: '',
				sortOrder: 0,
				createdAt: now
			},
			{
				id: 'e2',
				householdId: 'hh1',
				name: 'Mia (4)',
				avatarEmoji: 'M',
				avatarColor: '#9C5B70',
				notes: '',
				sortOrder: 1,
				createdAt: now
			}
		]);
		await testDb.db.insert(eaterPreferences).values([
			{
				id: 'p1',
				eaterProfileId: 'e1',
				kind: 'allergy',
				value: 'dairy',
				ingredientId: 'ing-cheddar',
				severity: 'hard',
				allergySeverity: 'severe',
				note: '',
				createdAt: now
			},
			{
				id: 'p2',
				eaterProfileId: 'e2',
				kind: 'dislike',
				value: 'mushrooms',
				ingredientId: 'ing-mush',
				severity: 'soft',
				allergySeverity: null,
				note: '',
				createdAt: now
			}
		]);
	});

	afterEach(() => {
		testDb.close();
	});

	it('generates a shopping list from meal plan entries with severity & dislike alerts and merges recipe additions', async () => {
		const list1 = await getOrCreateActiveShoppingList(testDb.db, 'hh1');
		const list2 = await getOrCreateActiveShoppingList(testDb.db, 'hh1');
		expect(list1.id).toBe(list2.id);

		const allergies = await loadHouseholdAllergies(testDb.db, 'hh1');
		expect(allergies).toHaveLength(1);
		const alerts = await loadHouseholdShoppingAlerts(testDb.db, 'hh1');
		expect(alerts.dislikes).toHaveLength(1);

		const rec = await createRecipe(testDb.db, 'hh1', 'u1', {
			title: 'Mushroom Cheese Melt',
			summary: '',
			visibility: 'household',
			sourceType: 'internal',
			sourceUrl: null,
			prepMins: 5,
			cookMins: 10,
			servings: 2,
			imageKey: null,
			placeholderTheme: 'bake',
			textures: ['creamy'],
			servingTemp: 'warm',
			isSeparatedFriendly: false,
			allergens: [],
			tagSlugs: [],
			ingredients: [
				{ rawName: 'Mild cheddar', quantity: 100, unit: 'g', prepNote: '', isOptional: false },
				{ rawName: 'Mushrooms', quantity: 150, unit: 'g', prepNote: '', isOptional: false }
			],
			steps: []
		});

		const now = Math.floor(Date.now() / 1000);
		await testDb.db.insert(mealPlanEntries).values({
			id: 'mpe1',
			householdId: 'hh1',
			planDate: '2026-05-04',
			mealSlot: 'dinner',
			recipeId: rec.id,
			customTitle: null,
			servingsOverride: 4,
			absentMemberIdsJson: [],
			guestCovers: 0,
			notes: '',
			createdAt: now
		});

		const generated = await generateShoppingListFromEntries(
			testDb.db,
			'hh1',
			['mpe1'],
			'Week of May 4',
			'2026-05-04',
			'2026-05-10'
		);
		expect(generated.itemCount).toBe(2);

		let rows = await testDb.db
			.select()
			.from(shoppingListItems)
			.where(eq(shoppingListItems.listId, generated.listId));
		const cheddar = rows.find((r) => r.label === 'Cheddar cheese');
		const mush = rows.find((r) => r.label === 'Chestnut mushrooms');
		expect(cheddar?.quantity).toBe(200);
		expect(cheddar?.allergenFlagsJson).toEqual(['Dairy — Leo (severe)']);
		expect(mush?.quantity).toBe(300);
		expect(mush?.allergenFlagsJson).toEqual(['Dislike: Mia']);

		// Add the same recipe again — quantities should merge cleanly!
		const added = await addRecipeToActiveShoppingList(testDb.db, 'hh1', rec.id, 2);
		expect(added?.listId).toBe(generated.listId);
		rows = await testDb.db
			.select()
			.from(shoppingListItems)
			.where(eq(shoppingListItems.listId, generated.listId));
		expect(rows.find((r) => r.label === 'Cheddar cheese')?.quantity).toBe(300);

		// Missing recipe returns null
		expect(await addRecipeToActiveShoppingList(testDb.db, 'hh1', 'rec-missing')).toBeNull();

		// Adding a second recipe with a new unmapped ingredient appends a brand-new row
		const rec2 = await createRecipe(testDb.db, 'hh1', 'u1', {
			title: 'Toast',
			summary: '',
			visibility: 'household',
			sourceType: 'internal',
			sourceUrl: null,
			prepMins: 2,
			cookMins: 2,
			servings: 2,
			imageKey: null,
			placeholderTheme: 'crunch',
			textures: ['crunchy'],
			servingTemp: 'warm',
			isSeparatedFriendly: true,
			allergens: [],
			tagSlugs: [],
			ingredients: [
				{ rawName: 'Sourdough loaf', quantity: 2, unit: 'slices', prepNote: '', isOptional: false }
			],
			steps: []
		});
		await addRecipeToActiveShoppingList(testDb.db, 'hh1', rec2.id);
		rows = await testDb.db
			.select()
			.from(shoppingListItems)
			.where(eq(shoppingListItems.listId, generated.listId));
		expect(rows.some((r) => r.label === 'Sourdough loaf')).toBe(true);

		// Empty entryIds produces an empty archived-successor list cleanly
		const emptyGen = await generateShoppingListFromEntries(
			testDb.db,
			'hh1',
			[],
			'Empty Week',
			null,
			null
		);
		expect(emptyGen.itemCount).toBe(0);
	});
});
