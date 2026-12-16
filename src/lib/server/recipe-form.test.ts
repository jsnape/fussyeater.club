import { describe, it, expect } from 'vitest';
import { parseRecipeFormData } from './recipe-form';

function makeForm(entries: Record<string, string | string[]>): FormData {
	const fd = new FormData();
	for (const [key, value] of Object.entries(entries)) {
		if (Array.isArray(value)) {
			for (const v of value) fd.append(key, v);
		} else {
			fd.set(key, value);
		}
	}
	return fd;
}

describe('parseRecipeFormData', () => {
	it('parses an internal recipe with ingredient groups and yield text', () => {
		const fd = makeForm({
			title: 'Crispy Polenta Fish Fingers',
			summary: 'Golden and crunchy',
			visibility: 'public',
			sourceType: 'internal',
			prepMins: '10',
			cookMins: '15',
			servings: '4',
			yieldText: 'Makes 16 fingers',
			imageKey: 'recipes/fish.webp',
			placeholderTheme: 'crunch',
			servingTemp: 'warm',
			isSeparatedFriendly: 'on',
			textures: ['crunchy', 'dry'],
			allergens: ['fish', 'eggs'],
			tagSlugs: ['dinner', 'crunchy'],
			ingredientsJson: JSON.stringify([
				{ rawName: 'Cod fillets', quantity: '450', unit: 'g', prepNote: 'strips', groupName: 'Fish Fingers', isOptional: false },
				{ rawName: 'Greek yogurt', quantity: '', unit: 'tbsp', prepNote: '', groupName: 'Dip', isOptional: true },
				{ rawName: '   ', quantity: 1, unit: 'g', prepNote: '', groupName: '', isOptional: false }
			]),
			stepsJson: JSON.stringify([
				{ instruction: 'Coat cod and bake.', fussyEaterTip: 'Serve dip separately.' },
				{ instruction: '   ', fussyEaterTip: '' }
			])
		});

		const res = parseRecipeFormData(fd);
		expect(res.ok).toBe(true);
		if (res.ok) {
			expect(res.data.title).toBe('Crispy Polenta Fish Fingers');
			expect(res.data.yieldText).toBe('Makes 16 fingers');
			expect(res.data.imageKey).toBe('recipes/fish.webp');
			expect(res.data.sourceReference).toBeNull();
			expect(res.data.ingredients).toHaveLength(2);
			expect(res.data.ingredients[0].groupName).toBe('Fish Fingers');
			expect(res.data.ingredients[0].quantity).toBe(450);
			expect(res.data.ingredients[1].quantity).toBeNull();
			expect(res.data.ingredients[1].isOptional).toBe(true);
			expect(res.data.steps).toHaveLength(1);
		}
	});

	it('parses an external cookbook reference without requiring a URL', () => {
		const fd = makeForm({
			title: 'Cheesy Pinwheels',
			sourceType: 'external',
			bookTitle: 'What Mummy Makes',
			bookAuthor: 'Rebecca Wilson',
			bookPage: 'p. 94',
			ingredientsJson: '[]',
			stepsJson: '[]'
		});

		const res = parseRecipeFormData(fd);
		expect(res.ok).toBe(true);
		if (res.ok) {
			expect(res.data.sourceUrl).toBeNull();
			expect(res.data.sourceReference).toEqual({
				bookTitle: 'What Mummy Makes',
				author: 'Rebecca Wilson',
				page: 'p. 94'
			});
		}
	});

	it('validates external URL protocols and rejects missing source info', () => {
		const missing = parseRecipeFormData(
			makeForm({
				title: 'Mystery Dish',
				sourceType: 'external',
				ingredientsJson: '[]',
				stepsJson: '[]'
			})
		);
		expect(missing.ok).toBe(false);

		const badProto = parseRecipeFormData(
			makeForm({
				title: 'Bad Link',
				sourceType: 'external',
				sourceUrl: 'javascript:alert(1)',
				ingredientsJson: '[]',
				stepsJson: '[]'
			})
		);
		expect(badProto.ok).toBe(false);

		const badUrl = parseRecipeFormData(
			makeForm({
				title: 'Not A URL',
				sourceType: 'external',
				sourceUrl: 'not-a-valid-url',
				ingredientsJson: '[]',
				stepsJson: '[]'
			})
		);
		expect(badUrl.ok).toBe(false);
	});

	it('handles malformed JSON and strips unsafe image keys', () => {
		const badIng = parseRecipeFormData(makeForm({ title: 'Test', ingredientsJson: '{broken' }));
		expect(badIng.ok).toBe(false);

		const badSteps = parseRecipeFormData(
			makeForm({ title: 'Test', ingredientsJson: '[]', stepsJson: '{broken' })
		);
		expect(badSteps.ok).toBe(false);

		const unsafeImg = parseRecipeFormData(
			makeForm({
				title: 'Safe Recipe',
				imageKey: '../../etc/passwd',
				ingredientsJson: '[]',
				stepsJson: '[]'
			})
		);
		expect(unsafeImg.ok).toBe(true);
		if (unsafeImg.ok) {
			expect(unsafeImg.data.imageKey).toBeNull();
		}
	});
});
