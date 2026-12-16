import { describe, it, expect, vi } from 'vitest';
import { createTestD1 } from './test-d1';
import {
	users,
	households,
	ingredients,
	tags,
	eaterProfiles,
	eaterPreferences
} from './schema';
import { createRecipe } from '../recipes';
import { loadShowcaseData } from './showcase';

describe('loadShowcaseData', () => {
	it('returns fallback seed data when db is omitted or empty', async () => {
		const fallback = await loadShowcaseData();
		expect(fallback.source).toBe('fallback');
		expect(fallback.recipes.length).toBeGreaterThanOrEqual(6);
		expect(fallback.eaters.length).toBeGreaterThan(0);

		const testDb = createTestD1();
		try {
			const emptyRes = await loadShowcaseData(testDb.db);
			expect(emptyRes.source).toBe('fallback');
		} finally {
			testDb.close();
		}
	});

	it('loads hydrated public recipes and eater profiles from D1', async () => {
		const testDb = createTestD1();
		try {
			const now = Math.floor(Date.now() / 1000);
			await testDb.db.insert(users).values({
				id: 'u1',
				email: 'demo@example.com',
				name: 'Demo',
				passwordHash: 'hash',
				role: 'user',
				createdAt: now
			});
			await testDb.db.insert(households).values({
				id: 'hh1',
				name: 'Demo',
				slug: 'demo',
				createdBy: 'u1',
				createdAt: now
			});
			await testDb.db.insert(ingredients).values({
				id: 'ing-1',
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
			});
			await testDb.db.insert(tags).values({
				id: 't1',
				slug: 'dinner',
				label: 'Dinner',
				category: 'meal'
			});
			await testDb.db.insert(eaterProfiles).values({
				id: 'e1',
				householdId: 'hh1',
				name: 'Leo',
				avatarEmoji: 'L',
				avatarColor: '#456482',
				notes: '',
				sortOrder: 0,
				createdAt: now
			});
			await testDb.db.insert(eaterPreferences).values({
				id: 'p1',
				eaterProfileId: 'e1',
				kind: 'allergy',
				value: 'dairy',
				ingredientId: 'ing-1',
				severity: 'hard',
				allergySeverity: 'severe',
				note: '',
				createdAt: now
			});

			await createRecipe(testDb.db, 'hh1', 'u1', {
				title: 'Public Soup',
				summary: 'Silky',
				visibility: 'public',
				sourceType: 'internal',
				sourceUrl: null,
				prepMins: 5,
				cookMins: 15,
				servings: 4,
				imageKey: null,
				placeholderTheme: 'soup',
				textures: ['smooth'],
				servingTemp: 'warm',
				isSeparatedFriendly: true,
				allergens: [],
				tagSlugs: ['dinner'],
				ingredients: [
					{ rawName: 'Carrots', quantity: 2, unit: 'medium', prepNote: '', isOptional: false }
				],
				steps: [{ instruction: 'Simmer and blend.', fussyEaterTip: 'Serve in a mug.' }]
			});

			const loaded = await loadShowcaseData(testDb.db);
			expect(loaded.source).toBe('d1');
			expect(loaded.recipes).toHaveLength(1);
			expect(loaded.recipes[0].tags[0].slug).toBe('dinner');
			expect(loaded.recipes[0].steps[0].fussyEaterTip).toBe('Serve in a mug.');
			expect(loaded.eaters[0].preferences[0].allergySeverity).toBe('severe');
		} finally {
			testDb.close();
		}
	});

	it('falls back safely when D1 throws an error', async () => {
		const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const brokenDb = {
			select: () => {
				throw new Error('no such table');
			}
		} as unknown as Parameters<typeof loadShowcaseData>[0];

		const res = await loadShowcaseData(brokenDb);
		expect(res.source).toBe('fallback');
		expect(warnSpy).toHaveBeenCalledOnce();
		warnSpy.mockRestore();
	});
});
