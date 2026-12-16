export type ThemeId = 'soft-summer' | 'soft-autumn' | 'clear-spring' | 'cool-winter';
export type RadiusPreset = 'crisp' | 'subtle' | 'soft';
export type SurfacePreset = 'flat' | 'hairline' | 'elevated';

export interface ThemeMeta {
	id: ThemeId;
	name: string;
	shortName: string;
	season: string;
	tagline: string;
	description: string;
	defaultRadius: RadiusPreset;
	defaultSurface: SurfacePreset;
	swatches: Array<{ label: string; bg: string; fg: string; hex: string }>;
}

export const THEMES: Record<ThemeId, ThemeMeta> = {
	'soft-summer': {
		id: 'soft-summer',
		name: 'Soft Summer',
		shortName: 'Soft Summer',
		season: 'Cool · Muted',
		tagline: 'Dusty slate, eucalyptus & muted rose',
		description:
			'Low-contrast, velvety cool tones inspired by washed linen, coastal slate blue, misty sage, and muted mauve.',
		defaultRadius: 'crisp',
		defaultSurface: 'hairline',
		swatches: [
			{ label: 'Linen Mist', bg: '#F5F6F8', fg: '#262F3B', hex: '#F5F6F8' },
			{ label: 'Cool Cloud', bg: '#FFFFFF', fg: '#262F3B', hex: '#FFFFFF' },
			{ label: 'Slate Blue', bg: '#456482', fg: '#FFFFFF', hex: '#456482' },
			{ label: 'Eucalyptus', bg: '#466F6B', fg: '#FFFFFF', hex: '#466F6B' },
			{ label: 'Dusty Rose', bg: '#9C5B70', fg: '#FFFFFF', hex: '#9C5B70' },
			{ label: 'Cool Charcoal', bg: '#262F3B', fg: '#F5F6F8', hex: '#262F3B' }
		]
	},
	'soft-autumn': {
		id: 'soft-autumn',
		name: 'Soft Autumn',
		shortName: 'Soft Autumn',
		season: 'Warm · Muted',
		tagline: 'Oat linen, moss olive & spiced clay',
		description:
			'Warm sister palette to Soft Summer — velvety oat linen, gentle moss olive, muted terracotta clay, and warm espresso taupe.',
		defaultRadius: 'crisp',
		defaultSurface: 'hairline',
		swatches: [
			{ label: 'Oat Linen', bg: '#F6F3EE', fg: '#312A24', hex: '#F6F3EE' },
			{ label: 'Warm Cream', bg: '#FCFBF8', fg: '#312A24', hex: '#FCFBF8' },
			{ label: 'Moss Olive', bg: '#5A6B4C', fg: '#FFFFFF', hex: '#5A6B4C' },
			{ label: 'Spiced Clay', bg: '#9E5B46', fg: '#FFFFFF', hex: '#9E5B46' },
			{ label: 'Antique Ochre', bg: '#8F6B3E', fg: '#FFFFFF', hex: '#8F6B3E' },
			{ label: 'Warm Espresso', bg: '#312A24', fg: '#F6F3EE', hex: '#312A24' }
		]
	},
	'clear-spring': {
		id: 'clear-spring',
		name: 'Clear Spring',
		shortName: 'Spring',
		season: 'Warm · Fresh',
		tagline: 'Crisp ivory, botanical teal & sunlit coral',
		description:
			'Bright, sunlit clarity without feeling childish — crisp warm ivory paired with botanical pine-teal, clear coral, and fresh mint washes.',
		defaultRadius: 'crisp',
		defaultSurface: 'hairline',
		swatches: [
			{ label: 'Crisp Ivory', bg: '#FAFAF5', fg: '#1E2E26', hex: '#FAFAF5' },
			{ label: 'Meadow Wash', bg: '#EEF4EC', fg: '#1E2E26', hex: '#EEF4EC' },
			{ label: 'Spring Teal', bg: '#1E7363', fg: '#FFFFFF', hex: '#1E7363' },
			{ label: 'Sunlit Coral', bg: '#C4493B', fg: '#FFFFFF', hex: '#C4493B' },
			{ label: 'Clear Aqua', bg: '#257482', fg: '#FFFFFF', hex: '#257482' },
			{ label: 'Deep Pine', bg: '#1E2E26', fg: '#FAFAF5', hex: '#1E2E26' }
		]
	},
	'cool-winter': {
		id: 'cool-winter',
		name: 'Cool Winter',
		shortName: 'Winter',
		season: 'Cool · Crisp',
		tagline: 'Icy white, royal sapphire & winter berry',
		description:
			'High-clarity, architectural contrast pairing icy cool white surfaces with deep cobalt blue, winter emerald, and crisp fuchsia-plum.',
		defaultRadius: 'crisp',
		defaultSurface: 'hairline',
		swatches: [
			{ label: 'Icy White', bg: '#F7F9FC', fg: '#111827', hex: '#F7F9FC' },
			{ label: 'Ice Wash', bg: '#E8EEF7', fg: '#111827', hex: '#E8EEF7' },
			{ label: 'Royal Cobalt', bg: '#1D4E89', fg: '#FFFFFF', hex: '#1D4E89' },
			{ label: 'Winter Pine', bg: '#176B5B', fg: '#FFFFFF', hex: '#176B5B' },
			{ label: 'Winter Berry', bg: '#9D174D', fg: '#FFFFFF', hex: '#9D174D' },
			{ label: 'Midnight Ink', bg: '#111827', fg: '#F7F9FC', hex: '#111827' }
		]
	}
};

export const THEME_LIST: ThemeMeta[] = [
	THEMES['soft-summer'],
	THEMES['soft-autumn'],
	THEMES['clear-spring'],
	THEMES['cool-winter']
];
