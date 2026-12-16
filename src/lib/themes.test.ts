import { describe, it, expect } from 'vitest';
import { THEMES, THEME_LIST } from './themes';

describe('seasonal themes', () => {
	it('exposes Soft Summer as the primary palette with crisp corners and hairline surfaces', () => {
		expect(THEMES['soft-summer'].defaultRadius).toBe('crisp');
		expect(THEMES['soft-summer'].defaultSurface).toBe('hairline');
		expect(THEME_LIST).toHaveLength(4);
		expect(THEME_LIST[0].id).toBe('soft-summer');
	});
});
