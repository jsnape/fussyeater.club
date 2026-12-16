import { describe, it, expect } from 'vitest';
import { evaluateHouseholdCompatibility } from './compatibility';
import { DEMO_EATERS } from '#lib/server/db/seed-data';

describe('evaluateHouseholdCompatibility', () => {
	it('flags allergy as hard conflict with severity and keeps safe eaters green', () => {
		const res = evaluateHouseholdCompatibility(
			{
				allergens: ['gluten', 'dairy'],
				textures: ['creamy', 'soft'],
				ingredients: [
					{ rawName: 'Pasta', canonicalSlug: 'pasta', allergens: ['gluten'] },
					{ rawName: 'Cheddar cheese', canonicalSlug: 'cheddar-cheese', allergens: ['dairy'] }
				]
			},
			DEMO_EATERS
		);

		expect(res.overall).toBe('allergy');
		expect(res.highestAllergySeverity).toBe('severe');
		const leo = res.eaters.find((e) => e.eaterId === 'eater-leo');
		const mia = res.eaters.find((e) => e.eaterId === 'eater-mia');
		const sam = res.eaters.find((e) => e.eaterId === 'eater-sam');

		expect(leo?.status).toBe('allergy');
		expect(leo?.highestAllergySeverity).toBe('severe');
		expect(leo?.reasons[0]).toContain('severe allergy');
		expect(mia?.status).toBe('tweak');
		expect(sam?.status).toBe('safe');
	});

	it('normalizes legacy allergen names (egg/eggs, soy/soya) and tracks mild vs moderate severity', () => {
		const res = evaluateHouseholdCompatibility(
			{
				allergens: ['egg', 'soy'],
				textures: [],
				ingredients: [{ rawName: 'Free-range eggs', allergens: ['eggs'] }]
			},
			[
				{
					id: 'e1',
					name: 'Alex',
					avatarEmoji: '',
					avatarColor: '#456482',
					preferences: [
						{ kind: 'allergy', value: 'eggs', severity: 'hard', allergySeverity: 'mild' },
						{ kind: 'allergy', value: 'soya', severity: 'hard', allergySeverity: 'moderate' }
					]
				}
			]
		);

		expect(res.overall).toBe('allergy');
		expect(res.highestAllergySeverity).toBe('moderate');
		expect(res.eaters[0].reasons).toEqual([
			'Contains eggs (mild allergy)',
			'Contains soya (moderate allergy)'
		]);
	});

	it('excludes absent eaters from compatibility evaluation', () => {
		const res = evaluateHouseholdCompatibility(
			{
				allergens: ['dairy'],
				textures: ['soft'],
				ingredients: [{ rawName: 'Cheddar cheese', allergens: ['dairy'] }]
			},
			DEMO_EATERS,
			['eater-leo']
		);

		expect(res.overall).toBe('safe');
		expect(res.totalEaters).toBe(2);
		expect(res.eaters.some((e) => e.eaterId === 'eater-leo')).toBe(false);
	});

	it('marks optional disliked ingredient as a soft tweak', () => {
		const res = evaluateHouseholdCompatibility(
			{
				allergens: ['gluten'],
				textures: ['crunchy', 'separated'],
				ingredients: [
					{ rawName: 'Cucumber sticks', canonicalSlug: 'cucumber' },
					{ rawName: 'Mushrooms', canonicalSlug: 'mushrooms', isOptional: true }
				]
			},
			DEMO_EATERS
		);

		expect(res.overall).toBe('tweak');
		const mia = res.eaters.find((e) => e.eaterId === 'eater-mia');
		expect(mia?.status).toBe('tweak');
		expect(mia?.reasons[0]).toContain('optional');
		expect(mia?.safeFoodHits).toContain('cucumber');
	});

	it('marks recipe safe for all when no allergens or dislikes match', () => {
		const res = evaluateHouseholdCompatibility(
			{
				allergens: [],
				textures: ['smooth'],
				ingredients: [
					{ rawName: 'Carrots', canonicalSlug: 'carrot' },
					{ rawName: 'Red lentils', canonicalSlug: 'red-lentils' }
				]
			},
			DEMO_EATERS
		);

		expect(res.overall).toBe('safe');
		expect(res.safeCount).toBe(3);
	});
});
