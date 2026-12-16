import { normalizeAllergen, formatAllergenLabel } from './allergens';

export type AisleCategory =
	| 'produce'
	| 'meat_fish'
	| 'dairy'
	| 'bakery'
	| 'pantry'
	| 'frozen'
	| 'spices'
	| 'other';

export const AISLE_ORDER: AisleCategory[] = [
	'produce',
	'meat_fish',
	'dairy',
	'bakery',
	'pantry',
	'frozen',
	'spices',
	'other'
];

export const AISLE_LABELS: Record<AisleCategory, string> = {
	produce: 'Produce',
	meat_fish: 'Meat & Fish',
	dairy: 'Dairy & Alternatives',
	bakery: 'Bakery',
	pantry: 'Pantry',
	frozen: 'Frozen',
	spices: 'Herbs & Spices',
	other: 'Other'
};

export interface PlannedRecipeIngredientInput {
	recipeId: string;
	recipeTitle: string;
	recipeServings: number;
	plannedServings: number;
	ingredientId: string | null;
	canonicalSlug?: string | null;
	rawName: string;
	canonicalName: string | null;
	quantity: number | null;
	unit: string;
	aisleCategory: AisleCategory;
	allergens: string[];
	isOptional: boolean;
}

export interface HouseholdAllergyInput {
	eaterName: string;
	allergen: string;
	severity?: 'severe' | 'moderate' | 'mild' | null;
}

export interface HouseholdDislikeInput {
	eaterName: string;
	value: string;
	ingredientId?: string | null;
	ingredientSlug?: string | null;
}

export function isDislikeFlag(flag: string): boolean {
	return flag.startsWith('Dislike:');
}

export interface AggregatedShoppingItem {
	ingredientId: string | null;
	label: string;
	quantity: number | null;
	unit: string;
	aisleCategory: AisleCategory;
	sourceRecipeIds: string[];
	allergenFlags: string[];
}

function normalizeUnit(
	quantity: number | null,
	rawUnit: string
): { quantity: number | null; unit: string; family: string } {
	const unit = rawUnit.trim().toLowerCase();
	if (quantity === null) {
		return { quantity: null, unit, family: unit || 'none' };
	}

	// Mass normalization -> grams
	if (unit === 'kg' || unit === 'kilogram' || unit === 'kilograms') {
		return { quantity: quantity * 1000, unit: 'g', family: 'mass' };
	}
	if (unit === 'g' || unit === 'gram' || unit === 'grams') {
		return { quantity, unit: 'g', family: 'mass' };
	}

	// Volume normalization -> ml
	if (unit === 'l' || unit === 'litre' || unit === 'litres' || unit === 'liter' || unit === 'liters') {
		return { quantity: quantity * 1000, unit: 'ml', family: 'volume' };
	}
	if (unit === 'ml' || unit === 'millilitre' || unit === 'milliliters') {
		return { quantity, unit: 'ml', family: 'volume' };
	}

	// Spoons
	if (unit === 'tbsp' || unit === 'tablespoon' || unit === 'tablespoons') {
		return { quantity, unit: 'tbsp', family: 'tbsp' };
	}
	if (unit === 'tsp' || unit === 'teaspoon' || unit === 'teaspoons') {
		return { quantity, unit: 'tsp', family: 'tsp' };
	}

	return { quantity, unit, family: unit || 'count' };
}

function formatDisplayUnit(quantity: number | null, unit: string): { quantity: number | null; unit: string } {
	if (quantity === null) return { quantity: null, unit };

	if (unit === 'g' && quantity >= 1000) {
		return { quantity: Number((quantity / 1000).toFixed(2)), unit: 'kg' };
	}
	if (unit === 'ml' && quantity >= 1000) {
		return { quantity: Number((quantity / 1000).toFixed(2)), unit: 'l' };
	}
	return { quantity: Number(quantity.toFixed(2)), unit };
}

export function aggregatePlannedIngredients(
	items: PlannedRecipeIngredientInput[],
	householdAllergies: HouseholdAllergyInput[] = [],
	householdDislikes: HouseholdDislikeInput[] = []
): AggregatedShoppingItem[] {
	const groups = new Map<
		string,
		{
			ingredientId: string | null;
			canonicalSlug: string | null;
			rawNames: Set<string>;
			label: string;
			quantity: number | null;
			unit: string;
			aisleCategory: AisleCategory;
			sourceRecipeIds: Set<string>;
			allergens: Set<string>;
		}
	>();

	for (const item of items) {
		const scale = item.plannedServings / Math.max(1, item.recipeServings);
		const scaledQty = item.quantity === null ? null : item.quantity * scale;
		const norm = normalizeUnit(scaledQty, item.unit);

		const baseKey = item.ingredientId
			? `id:${item.ingredientId}`
			: `name:${item.rawName.trim().toLowerCase()}`;
		const groupKey = `${baseKey}::${norm.family}`;

		const existing = groups.get(groupKey);
		if (existing) {
			if (existing.quantity !== null && norm.quantity !== null) {
				existing.quantity += norm.quantity;
			} else if (norm.quantity !== null) {
				existing.quantity = norm.quantity;
			}
			existing.sourceRecipeIds.add(item.recipeId);
			existing.rawNames.add(item.rawName.trim().toLowerCase());
			for (const a of item.allergens) existing.allergens.add(normalizeAllergen(a));
		} else {
			groups.set(groupKey, {
				ingredientId: item.ingredientId,
				canonicalSlug: item.canonicalSlug ?? null,
				rawNames: new Set([item.rawName.trim().toLowerCase()]),
				label: item.canonicalName || item.rawName.trim(),
				quantity: norm.quantity,
				unit: norm.unit,
				aisleCategory: item.aisleCategory,
				sourceRecipeIds: new Set([item.recipeId]),
				allergens: new Set(item.allergens.map(normalizeAllergen))
			});
		}
	}

	const result: AggregatedShoppingItem[] = [];
	for (const g of groups.values()) {
		const formatted = formatDisplayUnit(g.quantity, g.unit);
		const allergenFlags: string[] = [];

		for (const allergen of g.allergens) {
			const matching = householdAllergies.filter(
				(ha) => normalizeAllergen(ha.allergen) === allergen
			);

			if (matching.length > 0) {
				const eaters = matching.map((ha) => {
					const first = ha.eaterName.split(' ')[0];
					return ha.severity ? `${first} (${ha.severity})` : first;
				});
				allergenFlags.push(`${formatAllergenLabel(allergen)} — ${eaters.join(', ')}`);
			}
		}

		// Dislike callouts (prefixed with "Dislike:" for amber/primrose UI styling)
		const labelLower = g.label.toLowerCase();
		const dislikeEaters = new Set<string>();
		for (const dislike of householdDislikes) {
			const val = dislike.value.trim().toLowerCase();
			if (!val) continue;
			const idHit = Boolean(g.ingredientId && dislike.ingredientId && g.ingredientId === dislike.ingredientId);
			const slugHit = Boolean(
				g.canonicalSlug && dislike.ingredientSlug && g.canonicalSlug === dislike.ingredientSlug
			);
			const textHit =
				labelLower.includes(val) ||
				Array.from(g.rawNames).some((rn) => rn.includes(val));

			if (idHit || slugHit || textHit) {
				dislikeEaters.add(dislike.eaterName.split(' ')[0]);
			}
		}
		if (dislikeEaters.size > 0) {
			allergenFlags.push(`Dislike: ${Array.from(dislikeEaters).join(', ')}`);
		}

		result.push({
			ingredientId: g.ingredientId,
			label: g.label,
			quantity: formatted.quantity,
			unit: formatted.unit,
			aisleCategory: g.aisleCategory,
			sourceRecipeIds: Array.from(g.sourceRecipeIds),
			allergenFlags
		});
	}

	result.sort((a, b) => {
		const aisleDiff = AISLE_ORDER.indexOf(a.aisleCategory) - AISLE_ORDER.indexOf(b.aisleCategory);
		if (aisleDiff !== 0) return aisleDiff;
		return a.label.localeCompare(b.label);
	});

	return result;
}
