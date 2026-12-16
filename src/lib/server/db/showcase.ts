import { eq, asc } from 'drizzle-orm';
import type { Database } from './index';
import {
	recipes,
	recipeIngredients,
	recipeSteps,
	recipeTags,
	tags,
	ingredients,
	eaterProfiles,
	eaterPreferences
} from './schema';
import { SEED_RECIPES, DEMO_EATERS } from './seed-data';
import type { EaterProfileInput } from '#lib/domain/compatibility';

export interface LoadedRecipeCard {
	id: string;
	slug: string;
	title: string;
	summary: string;
	prepMins: number;
	cookMins: number;
	servings: number;
	placeholderTheme: 'pasta' | 'bowl' | 'bake' | 'crunch' | 'soup' | 'sweet';
	textures: string[];
	servingTemp: 'warm' | 'cold' | 'room-temp';
	isSeparatedFriendly: boolean;
	allergens: string[];
	tags: Array<{ slug: string; label: string }>;
	ingredients: Array<{
		rawName: string;
		canonicalSlug: string | null;
		quantity: number | null;
		unit: string;
		prepNote: string;
		isOptional: boolean;
		aisleCategory: string;
		allergens: string[];
	}>;
	steps: Array<{
		stepNumber: number;
		instruction: string;
		fussyEaterTip: string | null;
	}>;
}

export async function loadShowcaseData(db?: Database): Promise<{
	source: 'd1' | 'fallback';
	recipes: LoadedRecipeCard[];
	eaters: EaterProfileInput[];
}> {
	if (db) {
		try {
			const dbRecipes = await db
				.select()
				.from(recipes)
				.where(eq(recipes.visibility, 'public'))
				.orderBy(asc(recipes.title));

			if (dbRecipes.length > 0) {
				const [allIngs, allRecIngs, allSteps, allTags, allRecTags, dbEaters, dbPrefs] =
					await Promise.all([
						db.select().from(ingredients),
						db.select().from(recipeIngredients).orderBy(asc(recipeIngredients.sortOrder)),
						db.select().from(recipeSteps).orderBy(asc(recipeSteps.stepNumber)),
						db.select().from(tags),
						db.select().from(recipeTags),
						db.select().from(eaterProfiles).orderBy(asc(eaterProfiles.sortOrder)),
						db.select().from(eaterPreferences)
					]);

				const ingById = new Map(allIngs.map((i) => [i.id, i]));
				const tagById = new Map(allTags.map((t) => [t.id, t]));

				const mappedRecipes: LoadedRecipeCard[] = dbRecipes.map((r) => {
					const rIngs = allRecIngs
						.filter((ri) => ri.recipeId === r.id)
						.map((ri) => {
							const canonical = ri.ingredientId ? ingById.get(ri.ingredientId) : undefined;
							return {
								rawName: ri.rawName,
								canonicalSlug: canonical?.slug ?? null,
								quantity: ri.quantity,
								unit: ri.unit,
								prepNote: ri.prepNote,
								isOptional: ri.isOptional,
								aisleCategory: canonical?.aisleCategory ?? 'other',
								allergens: canonical?.allergensJson ?? []
							};
						});

					const rSteps = allSteps
						.filter((s) => s.recipeId === r.id)
						.map((s) => ({
							stepNumber: s.stepNumber,
							instruction: s.instruction,
							fussyEaterTip: s.fussyEaterTip
						}));

					const rTags = allRecTags
						.filter((rt) => rt.recipeId === r.id)
						.map((rt) => tagById.get(rt.tagId))
						.filter((t): t is NonNullable<typeof t> => Boolean(t))
						.map((t) => ({ slug: t.slug, label: t.label }));

					return {
						id: r.id,
						slug: r.slug,
						title: r.title,
						summary: r.summary,
						prepMins: r.prepMins,
						cookMins: r.cookMins,
						servings: r.servings,
						placeholderTheme: r.placeholderTheme,
						textures: r.texturesJson ?? [],
						servingTemp: r.servingTemp,
						isSeparatedFriendly: r.isSeparatedFriendly,
						allergens: r.allergensJson ?? [],
						tags: rTags,
						ingredients: rIngs,
						steps: rSteps
					};
				});

				const mappedEaters: EaterProfileInput[] =
					dbEaters.length > 0
						? dbEaters.map((e) => ({
								id: e.id,
								name: e.name,
								avatarEmoji: e.avatarEmoji,
								avatarColor: e.avatarColor,
								preferences: dbPrefs
									.filter((p) => p.eaterProfileId === e.id)
									.map((p) => ({
										kind: p.kind,
										value: p.value,
										ingredientSlug: p.ingredientId
											? (ingById.get(p.ingredientId)?.slug ?? null)
											: null,
										severity: p.severity,
										allergySeverity: p.allergySeverity,
										note: p.note
									}))
							}))
						: DEMO_EATERS;

				return { source: 'd1', recipes: mappedRecipes, eaters: mappedEaters };
			}
		} catch (err) {
			console.warn('D1 not migrated yet, falling back to in-memory seed data:', err);
		}
	}

	return {
		source: 'fallback',
		eaters: DEMO_EATERS,
		recipes: SEED_RECIPES.map((r) => ({
			id: r.id,
			slug: r.slug,
			title: r.title,
			summary: r.summary,
			prepMins: r.prepMins,
			cookMins: r.cookMins,
			servings: r.servings,
			placeholderTheme: r.placeholderTheme,
			textures: r.textures,
			servingTemp: r.servingTemp,
			isSeparatedFriendly: r.isSeparatedFriendly,
			allergens: r.allergens,
			tags: r.tags.map((slug) => ({ slug, label: slug.replace(/-/g, ' ') })),
			ingredients: r.ingredients.map((i) => ({
				rawName: i.rawName,
				canonicalSlug: i.ingredientSlug ?? null,
				quantity: i.quantity,
				unit: i.unit,
				prepNote: i.prepNote ?? '',
				isOptional: Boolean(i.isOptional),
				aisleCategory: 'pantry',
				allergens: []
			})),
			steps: r.steps.map((s, idx) => ({
				stepNumber: idx + 1,
				instruction: s.instruction,
				fussyEaterTip: s.fussyEaterTip ?? null
			}))
		}))
	};
}
