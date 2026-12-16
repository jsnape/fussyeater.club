import { describe, it, expect } from 'vitest';
import { stripAdjectives, pluralVariants, findCanonicalIngredient } from './plural-variants';

describe('pluralVariants and canonical ingredient matching', () => {
	it('strips leading size and prep adjectives', () => {
		expect(stripAdjectives('large eggs')).toBe('eggs');
		expect(stripAdjectives('fresh chopped carrots')).toBe('carrots');
		expect(stripAdjectives('unsweetened oat milk')).toBe('oat milk');
		expect(stripAdjectives('fresh')).toBe('fresh');
	});

	it('generates singular and plural variants for regular and irregular foods', () => {
		expect(pluralVariants('large eggs').has('egg')).toBe(true);
		expect(pluralVariants('tomatoes').has('tomato')).toBe(true);
		expect(pluralVariants('sweet potatoes').has('sweet potato')).toBe(true);
		expect(pluralVariants('strawberries').has('strawberry')).toBe(true);
		expect(pluralVariants('cherry').has('cherries')).toBe(true);
		expect(pluralVariants('radish').has('radishes')).toBe(true);
		expect(pluralVariants('radishes').has('radish')).toBe(true);
		expect(pluralVariants('').size).toBe(0);
	});

	it('matches recipes against canonical names, aliases, and word-boundary descriptors', () => {
		const canonicals = [
			{ id: '1', name: 'Egg', slug: 'egg', aliasesJson: ['free-range egg'] },
			{ id: '2', name: 'Courgette', slug: 'courgette', aliasesJson: ['zucchini'] },
			{ id: '3', name: 'Sweet potato', slug: 'sweet-potato', aliasesJson: [] }
		];

		expect(findCanonicalIngredient('Large eggs', canonicals)?.id).toBe('1');
		expect(findCanonicalIngredient('Fresh zucchinis', canonicals)?.id).toBe('2');
		expect(findCanonicalIngredient('Sweet potato wedges', canonicals)?.id).toBe('3');
		expect(findCanonicalIngredient('Unknown mystery spice', canonicals)).toBeUndefined();
	});
});
