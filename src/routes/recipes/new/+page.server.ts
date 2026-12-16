import { fail, redirect } from '@sveltejs/kit';
import { asc } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { ingredients, tags } from '#lib/server/db/schema';
import { requireHousehold } from '#lib/server/auth/guards';
import { parseRecipeFormData } from '#lib/server/recipe-form';
import { createRecipe } from '#lib/server/recipes';

export const load: PageServerLoad = async ({ locals, url }) => {
	requireHousehold(locals, url.pathname);
	if (!locals.db) {
		return { canonicalIngredients: [], allTags: [] };
	}

	const [canonicalIngredients, allTags] = await Promise.all([
		locals.db
			.select({ id: ingredients.id, name: ingredients.name })
			.from(ingredients)
			.orderBy(asc(ingredients.name)),
		locals.db
			.select({ id: tags.id, slug: tags.slug, label: tags.label })
			.from(tags)
			.orderBy(asc(tags.label))
	]);

	return {
		canonicalIngredients,
		allTags
	};
};

export const actions: Actions = {
	default: async ({ request, locals, url }) => {
		const { user, household } = requireHousehold(locals, url.pathname);
		if (!locals.db) {
			return fail(503, { error: 'Database unavailable.' });
		}

		const formData = await request.formData();
		const parsed = parseRecipeFormData(formData);
		if (!parsed.ok) {
			return fail(400, { error: parsed.error });
		}

		const created = await createRecipe(locals.db, household.id, user.id, parsed.data);
		throw redirect(303, `/recipes/${created.slug}`);
	}
};
