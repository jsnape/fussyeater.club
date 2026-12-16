import { error, fail, redirect } from '@sveltejs/kit';
import { asc } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { ingredients, tags } from '#lib/server/db/schema';
import { requireHousehold } from '#lib/server/auth/guards';
import { getVisibleRecipeBySlug, updateRecipe } from '#lib/server/recipes';
import { parseRecipeFormData } from '#lib/server/recipe-form';

export const load: PageServerLoad = async ({ params, locals, url }) => {
	const { household } = requireHousehold(locals, url.pathname);
	if (!locals.db) throw error(503, 'Database unavailable.');

	const [recipe, canonicalIngredients, allTags] = await Promise.all([
		getVisibleRecipeBySlug(locals.db, params.slug, household.id),
		locals.db
			.select({ id: ingredients.id, name: ingredients.name })
			.from(ingredients)
			.orderBy(asc(ingredients.name)),
		locals.db
			.select({ id: tags.id, slug: tags.slug, label: tags.label })
			.from(tags)
			.orderBy(asc(tags.label))
	]);

	if (!recipe) throw error(404, 'Recipe not found.');
	if (recipe.householdId !== household.id) {
		throw error(403, 'You can only edit recipes created by your household.');
	}

	return {
		recipe,
		canonicalIngredients,
		allTags
	};
};

export const actions: Actions = {
	default: async ({ request, params, locals, url }) => {
		const { household } = requireHousehold(locals, url.pathname);
		if (!locals.db) return fail(503, { error: 'Database unavailable.' });

		const existing = await getVisibleRecipeBySlug(locals.db, params.slug, household.id);
		if (!existing || existing.householdId !== household.id) {
			return fail(403, { error: 'You cannot edit this recipe.' });
		}

		const formData = await request.formData();
		const parsed = parseRecipeFormData(formData);
		if (!parsed.ok) {
			return fail(400, { error: parsed.error });
		}

		const updated = await updateRecipe(locals.db, existing.id, household.id, parsed.data);
		if (!updated) {
			return fail(404, { error: 'Recipe could not be updated.' });
		}

		throw redirect(303, `/recipes/${updated.slug}`);
	}
};
