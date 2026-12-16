const IGNORED_ADJECTIVES = new Set([
	'large',
	'medium',
	'small',
	'big',
	'tiny',
	'mini',
	'thin',
	'thick',
	'whole',
	'fresh',
	'dried',
	'frozen',
	'chopped',
	'diced',
	'sliced',
	'minced',
	'crushed',
	'ground',
	'grated',
	'peeled',
	'cooked',
	'raw',
	'ripe',
	'warm',
	'cold',
	'hot',
	'flat',
	'fine',
	'coarse',
	'lean',
	'mild',
	'smooth',
	'soft',
	'plain',
	'unsweetened',
	'baby',
	'organic',
	'free-range'
]);

const IRREGULAR_SINGULAR: Record<string, string> = {
	tomatoes: 'tomato',
	potatoes: 'potato',
	leaves: 'leaf',
	halves: 'half',
	loaves: 'loaf',
	cherries: 'cherry',
	berries: 'berry',
	strawberries: 'strawberry',
	blueberries: 'blueberry',
	raspberries: 'raspberry',
	anchovies: 'anchovy',
	chives: 'chive',
	olives: 'olive',
	peas: 'pea',
	peanuts: 'peanut',
	walnuts: 'walnut',
	almonds: 'almond',
	oats: 'oat',
	lentils: 'lentil'
};

const IRREGULAR_PLURAL: Record<string, string> = {
	tomato: 'tomatoes',
	potato: 'potatoes',
	leaf: 'leaves',
	half: 'halves',
	loaf: 'loaves',
	cherry: 'cherries',
	berry: 'berries',
	strawberry: 'strawberries',
	blueberry: 'blueberries',
	raspberry: 'raspberries',
	anchovy: 'anchovies'
};

function singularizeWord(word: string): string {
	if (IRREGULAR_SINGULAR[word]) return IRREGULAR_SINGULAR[word];
	if (word.length > 4 && word.endsWith('ies')) {
		return `${word.slice(0, -3)}y`;
	}
	if (word.length > 4 && /(ches|shes|xes|zes|sses)$/.test(word)) {
		return word.slice(0, -2);
	}
	if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss') && !word.endsWith('us')) {
		return word.slice(0, -1);
	}
	return word;
}

function pluralizeWord(word: string): string {
	if (IRREGULAR_PLURAL[word]) return IRREGULAR_PLURAL[word];
	if (word.endsWith('s') || word.endsWith('x') || word.endsWith('z') || word.endsWith('ch') || word.endsWith('sh')) {
		return word.endsWith('s') ? word : `${word}es`;
	}
	if (word.length > 2 && word.endsWith('y') && !/[aeiou]y$/.test(word)) {
		return `${word.slice(0, -1)}ies`;
	}
	return `${word}s`;
}

export function stripAdjectives(name: string): string {
	const words = name.trim().toLowerCase().split(/\s+/).filter(Boolean);
	let start = 0;
	while (start < words.length - 1 && IGNORED_ADJECTIVES.has(words[start])) {
		start += 1;
	}
	return words.slice(start).join(' ');
}

export function pluralVariants(name: string): ReadonlySet<string> {
	const lower = name.trim().toLowerCase();
	if (!lower) return new Set();

	const stripped = stripAdjectives(lower);
	const bases = stripped !== lower ? [lower, stripped] : [lower];
	const variants = new Set<string>();

	for (const base of bases) {
		variants.add(base);
		const words = base.split(/\s+/);
		const last = words[words.length - 1];
		const prefix = words.slice(0, -1);

		const sing = singularizeWord(last);
		const plur = pluralizeWord(sing);
		variants.add([...prefix, sing].join(' '));
		variants.add([...prefix, plur].join(' '));
	}

	return variants;
}

export interface MatchableIngredient {
	id: string;
	name: string;
	slug: string;
	aliasesJson?: string[] | null;
}

export function findCanonicalIngredient<T extends MatchableIngredient>(
	rawName: string,
	canonicals: readonly T[]
): T | undefined {
	const candidates = pluralVariants(rawName);
	if (candidates.size === 0) return undefined;

	// Pass 1: exact variant match on canonical name, slug, or aliases
	for (const ing of canonicals) {
		const ingVariants = new Set<string>([
			...pluralVariants(ing.name),
			ing.slug.toLowerCase(),
			...(ing.aliasesJson ?? []).flatMap((a) => [...pluralVariants(a)])
		]);

		for (const c of candidates) {
			if (ingVariants.has(c)) return ing;
		}
	}

	// Pass 2: whole-word suffix/containment fallback (e.g. "sweet potato wedges" -> "sweet potato")
	const stripped = stripAdjectives(rawName);
	let best: T | undefined;
	let bestLen = 0;
	for (const ing of canonicals) {
		const terms = [ing.name.toLowerCase(), ...(ing.aliasesJson ?? []).map((a) => a.toLowerCase())];
		for (const term of terms) {
			if (term.length < 3) continue;
			const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
			if (new RegExp(`\\b${escaped}s?\\b`, 'i').test(stripped) && term.length > bestLen) {
				best = ing;
				bestLen = term.length;
			}
		}
	}

	return best;
}
