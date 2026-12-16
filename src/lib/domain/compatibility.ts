import {
	normalizeAllergen,
	formatAllergenLabel,
	type AllergySeverity
} from './allergens';

export type PreferenceKind = 'allergy' | 'dislike' | 'texture_avoid' | 'safe_food';
export type PreferenceSeverity = 'hard' | 'soft';

export interface EaterPreferenceInput {
	kind: PreferenceKind;
	value: string;
	ingredientSlug?: string | null;
	severity: PreferenceSeverity;
	allergySeverity?: AllergySeverity | null;
	note?: string;
}

export interface EaterProfileInput {
	id: string;
	name: string;
	avatarEmoji: string;
	avatarColor: string;
	preferences: EaterPreferenceInput[];
}

export interface RecipeCompatibilityInput {
	allergens: string[];
	textures: string[];
	ingredients: Array<{
		rawName: string;
		canonicalSlug?: string | null;
		allergens?: string[];
		isOptional?: boolean;
	}>;
}

export type EaterStatus = 'safe' | 'tweak' | 'allergy';

export interface EaterCompatibilityResult {
	eaterId: string;
	eaterName: string;
	avatarEmoji: string;
	avatarColor: string;
	status: EaterStatus;
	highestAllergySeverity: AllergySeverity | null;
	reasons: string[];
	safeFoodHits: string[];
}

export interface HouseholdCompatibilitySummary {
	overall: EaterStatus;
	highestAllergySeverity: AllergySeverity | null;
	safeCount: number;
	totalEaters: number;
	eaters: EaterCompatibilityResult[];
}

const SEVERITY_RANK: Record<AllergySeverity, number> = {
	mild: 1,
	moderate: 2,
	severe: 3
};

function normalize(value: string): string {
	return value.trim().toLowerCase();
}

function higherSeverity(
	a: AllergySeverity | null,
	b: AllergySeverity | null
): AllergySeverity | null {
	if (!a) return b;
	if (!b) return a;
	return SEVERITY_RANK[a] >= SEVERITY_RANK[b] ? a : b;
}

export function evaluateHouseholdCompatibility(
	recipe: RecipeCompatibilityInput,
	eaters: EaterProfileInput[],
	absentEaterIds: readonly string[] = []
): HouseholdCompatibilitySummary {
	const absentSet = new Set(absentEaterIds);
	const attendingEaters = eaters.filter((e) => !absentSet.has(e.id));

	const recipeAllergens = new Set<string>(recipe.allergens.map(normalizeAllergen));
	for (const ing of recipe.ingredients) {
		for (const allergen of ing.allergens ?? []) {
			recipeAllergens.add(normalizeAllergen(allergen));
		}
	}

	const recipeTextures = new Set<string>(recipe.textures.map(normalize));

	const results: EaterCompatibilityResult[] = attendingEaters.map((eater) => {
		let status: EaterStatus = 'safe';
		let highestAllergySeverity: AllergySeverity | null = null;
		const reasons: string[] = [];
		const safeFoodHits: string[] = [];

		for (const pref of eater.preferences) {
			const val = normalize(pref.value);
			const normAllergen = normalizeAllergen(pref.value);
			const slug = pref.ingredientSlug ? normalize(pref.ingredientSlug) : null;

			if (pref.kind === 'allergy') {
				const allergenHit =
					recipeAllergens.has(normAllergen) ||
					recipe.ingredients.some((ing) => {
						const raw = normalize(ing.rawName);
						const ingSlug = ing.canonicalSlug ? normalize(ing.canonicalSlug) : '';
						return (
							raw.includes(val) ||
							raw.includes(normAllergen) ||
							(slug && ingSlug === slug)
						);
					});

				if (allergenHit) {
					const sev: AllergySeverity = pref.allergySeverity ?? 'severe';
					status = 'allergy';
					highestAllergySeverity = higherSeverity(highestAllergySeverity, sev);
					reasons.push(`Contains ${formatAllergenLabel(pref.value).toLowerCase()} (${sev} allergy)`);
				}
			} else if (pref.kind === 'dislike') {
				const matchedIng = recipe.ingredients.find((ing) => {
					const raw = normalize(ing.rawName);
					const ingSlug = ing.canonicalSlug ? normalize(ing.canonicalSlug) : '';
					return raw.includes(val) || (slug && ingSlug === slug);
				});

				if (matchedIng) {
					if (status !== 'allergy') status = 'tweak';
					reasons.push(
						matchedIng.isOptional
							? `Dislikes ${pref.value} (optional — easy to leave out)`
							: `Dislikes ${pref.value}`
					);
				}
			} else if (pref.kind === 'texture_avoid') {
				if (recipeTextures.has(val)) {
					if (status !== 'allergy') status = 'tweak';
					reasons.push(`Avoids ${pref.value} texture`);
				}
			} else if (pref.kind === 'safe_food') {
				const matchedSafe = recipe.ingredients.some((ing) => {
					const raw = normalize(ing.rawName);
					const ingSlug = ing.canonicalSlug ? normalize(ing.canonicalSlug) : '';
					return raw.includes(val) || (slug && ingSlug === slug);
				});
				if (matchedSafe) {
					safeFoodHits.push(pref.value);
				}
			}
		}

		return {
			eaterId: eater.id,
			eaterName: eater.name,
			avatarEmoji: eater.avatarEmoji,
			avatarColor: eater.avatarColor,
			status,
			highestAllergySeverity,
			reasons,
			safeFoodHits
		};
	});

	let overall: EaterStatus = 'safe';
	let highestAllergy: AllergySeverity | null = null;
	for (const r of results) {
		if (r.status === 'allergy') {
			overall = 'allergy';
			highestAllergy = higherSeverity(highestAllergy, r.highestAllergySeverity);
		} else if (r.status === 'tweak' && overall !== 'allergy') {
			overall = 'tweak';
		}
	}

	return {
		overall,
		highestAllergySeverity: highestAllergy,
		safeCount: results.filter((r) => r.status === 'safe').length,
		totalEaters: results.length,
		eaters: results
	};
}
