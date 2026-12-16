import { describe, it, expect } from 'vitest';
import { formatScaledQuantity } from './fractions';

describe('formatScaledQuantity', () => {
	it('formats common culinary fractions cleanly', () => {
		expect(formatScaledQuantity(1, 0.5)).toBe('½');
		expect(formatScaledQuantity(1, 1.25)).toBe('1¼');
		expect(formatScaledQuantity(1, 0.333)).toBe('⅓');
		expect(formatScaledQuantity(2, 0.75)).toBe('1½');
	});

	it('rounds larger metric weights cleanly', () => {
		expect(formatScaledQuantity(320, 1.25)).toBe('400');
		expect(formatScaledQuantity(150, 1.25)).toBe('188');
	});

	it('handles null, zero, near-integers, and decimal fallback quantities gracefully', () => {
		expect(formatScaledQuantity(null, 2)).toBe('');
		expect(formatScaledQuantity(0, 2)).toBe('0');
		expect(formatScaledQuantity(2.02, 1)).toBe('2');
		expect(formatScaledQuantity(1.98, 1)).toBe('2');
		expect(formatScaledQuantity(1.42, 1)).toBe('1.4');
	});
});
