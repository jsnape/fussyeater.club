import { error, fail, redirect } from '@sveltejs/kit';
import { eq, and } from 'drizzle-orm';
import { env } from 'cloudflare:workers';
import type { Actions, PageServerLoad } from './$types';
import { householdRecipeNotes, recipes, mealPlanEntries } from '#lib/server/db/schema';
import { addRecipeToActiveShoppingList } from '#lib/server/shopping';
import {
	getVisibleRecipeBySlug,
	loadHouseholdEaters,
	type EaterVerdict
} from '#lib/server/recipes';
import { requireHousehold } from '#lib/server/auth/guards';

export const load: PageServerLoad = async ({ params, locals }) => {
	if (!locals.db) {
		throw error(503, 'Database unavailable.');
	}

	const activeHouseholdId = locals.activeHousehold?.id ?? null;
	const [recipe, eaters] = await Promise.all([
		getVisibleRecipeBySlug(locals.db, params.slug, activeHouseholdId),
		loadHouseholdEaters(locals.db, activeHouseholdId)
	]);

	if (!recipe) {
		throw error(404, 'Recipe not found.');
	}

	const canEdit = Boolean(activeHouseholdId && recipe.householdId === activeHouseholdId);

	return {
		recipe,
		eaters,
		canEdit
	};
};

export const actions: Actions = {
	toggleFavorite: async ({ params, locals, url }) => {
		const { household } = requireHousehold(locals, url.pathname);
		if (!locals.db) return fail(503, { error: 'Database unavailable.' });

		const recipe = await getVisibleRecipeBySlug(locals.db, params.slug, household.id);
		if (!recipe) return fail(404, { error: 'Recipe not found.' });

		const existing = await locals.db
			.select()
			.from(householdRecipeNotes)
			.where(
				and(
					eq(householdRecipeNotes.householdId, household.id),
					eq(householdRecipeNotes.recipeId, recipe.id)
				)
			)
			.limit(1);

		const now = Math.floor(Date.now() / 1000);
		if (existing[0]) {
			await locals.db
				.update(householdRecipeNotes)
				.set({ isFavorite: !existing[0].isFavorite, updatedAt: now })
				.where(
					and(
						eq(householdRecipeNotes.householdId, household.id),
						eq(householdRecipeNotes.recipeId, recipe.id)
					)
				);
		} else {
			await locals.db.insert(householdRecipeNotes).values({
				householdId: household.id,
				recipeId: recipe.id,
				isFavorite: true,
				eaterVerdictsJson: {},
				notes: '',
				updatedAt: now
			});
		}

		return { ok: true };
	},

	saveNotes: async ({ request, params, locals, url }) => {
		const { household } = requireHousehold(locals, url.pathname);
		if (!locals.db) return fail(503, { error: 'Database unavailable.' });

		const recipe = await getVisibleRecipeBySlug(locals.db, params.slug, household.id);
		if (!recipe) return fail(404, { error: 'Recipe not found.' });

		const formData = await request.formData();
		const notes = String(formData.get('notes') ?? '').trim().slice(0, 1000);

		const verdicts: Record<string, EaterVerdict> = {};
		const validVerdicts = new Set<EaterVerdict>(['loved', 'ok', 'tweak', 'nope']);
		for (const [key, val] of formData.entries()) {
			if (key.startsWith('verdict_')) {
				const eaterId = key.slice('verdict_'.length);
				const v = String(val) as EaterVerdict;
				if (validVerdicts.has(v)) {
					verdicts[eaterId] = v;
				}
			}
		}

		const existing = await locals.db
			.select()
			.from(householdRecipeNotes)
			.where(
				and(
					eq(householdRecipeNotes.householdId, household.id),
					eq(householdRecipeNotes.recipeId, recipe.id)
				)
			)
			.limit(1);

		const now = Math.floor(Date.now() / 1000);
		if (existing[0]) {
			await locals.db
				.update(householdRecipeNotes)
				.set({
					notes,
					eaterVerdictsJson: verdicts,
					updatedAt: now
				})
				.where(
					and(
						eq(householdRecipeNotes.householdId, household.id),
						eq(householdRecipeNotes.recipeId, recipe.id)
					)
				);
		} else {
			await locals.db.insert(householdRecipeNotes).values({
				householdId: household.id,
				recipeId: recipe.id,
				isFavorite: false,
				eaterVerdictsJson: verdicts,
				notes,
				updatedAt: now
			});
		}

		return { notesSaved: true };
	},

	addToPlan: async ({ request, params, locals, url }) => {
		const { household } = requireHousehold(locals, url.pathname);
		if (!locals.db) return fail(503, { error: 'Database unavailable.' });

		const recipe = await getVisibleRecipeBySlug(locals.db, params.slug, household.id);
		if (!recipe) return fail(404, { error: 'Recipe not found.' });

		const formData = await request.formData();
		const planDate = String(formData.get('planDate') ?? '');
		const mealSlot = String(formData.get('mealSlot') ?? 'dinner') as
			| 'breakfast'
			| 'lunch'
			| 'dinner'
			| 'snack';
		const servingsOverride = Number(formData.get('servingsOverride') ?? recipe.servings);

		if (!/^\d{4}-\d{2}-\d{2}$/.test(planDate)) {
			return fail(400, { error: 'Please pick a valid date.' });
		}

		const now = Math.floor(Date.now() / 1000);
		await locals.db.insert(mealPlanEntries).values({
			id: `mp_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
			householdId: household.id,
			planDate,
			mealSlot,
			recipeId: recipe.id,
			customTitle: null,
			servingsOverride: Number.isFinite(servingsOverride) ? servingsOverride : recipe.servings,
			notes: '',
			createdAt: now
		});

		return { addedToPlan: `${planDate} (${mealSlot})` };
	},

	addToShopping: async ({ request, params, locals, url }) => {
		const { household } = requireHousehold(locals, url.pathname);
		if (!locals.db) return fail(503, { error: 'Database unavailable.' });

		const recipe = await getVisibleRecipeBySlug(locals.db, params.slug, household.id);
		if (!recipe) return fail(404, { error: 'Recipe not found.' });

		const formData = await request.formData();
		const servingsOverride = Number(formData.get('servingsOverride') ?? recipe.servings);

		const res = await addRecipeToActiveShoppingList(
			locals.db,
			household.id,
			recipe.id,
			Number.isFinite(servingsOverride) ? servingsOverride : recipe.servings
		);

		return { addedToShoppingCount: res?.itemCount ?? 0 };
	},

	deleteRecipe: async ({ params, locals, url }) => {
		const { household } = requireHousehold(locals, url.pathname);
		if (!locals.db) return fail(503, { error: 'Database unavailable.' });

		const recipe = await getVisibleRecipeBySlug(locals.db, params.slug, household.id);
		if (!recipe || recipe.householdId !== household.id) {
			return fail(403, { error: 'You can only delete recipes belonging to your household.' });
		}

		if (recipe.imageKey && env?.MEDIA_BUCKET) {
			try {
				await env.MEDIA_BUCKET.delete(recipe.imageKey);
			} catch (err) {
				console.warn('Failed to delete R2 object during recipe delete:', err);
			}
		}

		await locals.db.delete(recipes).where(eq(recipes.id, recipe.id));
		throw redirect(303, '/recipes');
	}
};
