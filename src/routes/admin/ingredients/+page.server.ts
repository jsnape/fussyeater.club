import { fail } from '@sveltejs/kit';
import { eq, asc } from 'drizzle-orm';
import { z } from 'zod';
import type { Actions, PageServerLoad } from './$types';
import { ingredients } from '#lib/server/db/schema';
import { requireAuth } from '#lib/server/auth/guards';
import {
	FOOD_GROUPS,
	PLANT_COLOURS,
	isPlantFoodGroup,
	mergeDefaultAllergens,
	normalizeAllergen,
	type FoodGroup,
	type PlantColour
} from '#lib/domain/allergens';
import {
	createCanonicalIngredient,
	getUnmappedIngredients,
	linkMatchingRecipeIngredients
} from '#lib/server/ingredients';
import type { AisleCategory } from '#lib/domain/shopping';

const ingredientSchema = z.object({
	name: z.string().trim().min(1, 'Please enter an ingredient name').max(80),
	foodGroup: z.enum(FOOD_GROUPS),
	aisleCategory: z.enum([
		'produce',
		'dairy',
		'meat_fish',
		'pantry',
		'bakery',
		'frozen',
		'spices',
		'other'
	]),
	plantColour: z
		.string()
		.optional()
		.transform((v) =>
			v && (PLANT_COLOURS as readonly string[]).includes(v) ? (v as PlantColour) : null
		),
	aliases: z
		.string()
		.optional()
		.default('')
		.transform((raw) =>
			raw
				.split(',')
				.map((s) => s.trim().toLowerCase())
				.filter(Boolean)
		),
	description: z.string().trim().max(240).optional().default(''),
	allergens: z.array(z.string().trim().min(1)).default([])
});

export const load: PageServerLoad = async ({ locals, url }) => {
	const user = requireAuth(locals, url.pathname);

	if (user.role !== 'admin') {
		return {
			authorized: false,
			ingredients: [],
			unmappedCount: 0
		};
	}

	if (!locals.db) {
		return {
			authorized: true,
			ingredients: [],
			unmappedCount: 0
		};
	}

	const [rows, unmapped] = await Promise.all([
		locals.db.select().from(ingredients).orderBy(asc(ingredients.name)),
		getUnmappedIngredients(locals.db)
	]);

	return {
		authorized: true,
		ingredients: rows,
		unmappedCount: unmapped.length
	};
};

export const actions: Actions = {
	create: async ({ request, locals, url }) => {
		const user = requireAuth(locals, url.pathname);
		if (user.role !== 'admin') return fail(403, { error: 'Admin access required.' });
		if (!locals.db) return fail(503, { error: 'Database unavailable.' });

		const formData = await request.formData();
		const parsed = ingredientSchema.safeParse({
			name: String(formData.get('name') ?? ''),
			foodGroup: String(formData.get('foodGroup') ?? 'other'),
			aisleCategory: String(formData.get('aisleCategory') ?? 'other'),
			plantColour: String(formData.get('plantColour') ?? ''),
			aliases: String(formData.get('aliases') ?? ''),
			description: String(formData.get('description') ?? ''),
			allergens: formData.getAll('allergens').map(String)
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid ingredient.' });
		}

		const created = await createCanonicalIngredient(locals.db, {
			name: parsed.data.name,
			foodGroup: parsed.data.foodGroup as FoodGroup,
			aisleCategory: parsed.data.aisleCategory as AisleCategory,
			plantColour: parsed.data.plantColour,
			aliases: parsed.data.aliases,
			description: parsed.data.description,
			allergens: parsed.data.allergens
		});

		if (!created.ok) {
			return fail(400, { error: created.error });
		}

		return { message: `Added "${parsed.data.name}".` };
	},

	update: async ({ request, locals, url }) => {
		const user = requireAuth(locals, url.pathname);
		if (user.role !== 'admin') return fail(403, { error: 'Admin access required.' });
		if (!locals.db) return fail(503, { error: 'Database unavailable.' });

		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		const parsed = ingredientSchema.safeParse({
			name: String(formData.get('name') ?? ''),
			foodGroup: String(formData.get('foodGroup') ?? 'other'),
			aisleCategory: String(formData.get('aisleCategory') ?? 'other'),
			plantColour: String(formData.get('plantColour') ?? ''),
			aliases: String(formData.get('aliases') ?? ''),
			description: String(formData.get('description') ?? ''),
			allergens: formData.getAll('allergens').map(String)
		});

		if (!id || !parsed.success) {
			return fail(400, { error: parsed.error?.issues[0]?.message ?? 'Invalid update.' });
		}

		const allergens = mergeDefaultAllergens(parsed.data.foodGroup, parsed.data.allergens).map(
			normalizeAllergen
		);

		await locals.db
			.update(ingredients)
			.set({
				name: parsed.data.name,
				foodGroup: parsed.data.foodGroup as FoodGroup,
				aisleCategory: parsed.data.aisleCategory as AisleCategory,
				plantColour: isPlantFoodGroup(parsed.data.foodGroup) ? parsed.data.plantColour : null,
				aliasesJson: Array.from(
					new Set(parsed.data.aliases.filter((a) => a !== parsed.data.name.toLowerCase()))
				),
				description: parsed.data.description,
				allergensJson: allergens
			})
			.where(eq(ingredients.id, id));

		await linkMatchingRecipeIngredients(locals.db);
		return { message: `Updated "${parsed.data.name}".` };
	},

	delete: async ({ request, locals, url }) => {
		const user = requireAuth(locals, url.pathname);
		if (user.role !== 'admin') return fail(403, { error: 'Admin access required.' });
		if (!locals.db) return fail(503, { error: 'Database unavailable.' });

		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		if (!id) return fail(400, { error: 'Missing ingredient ID.' });

		await locals.db.delete(ingredients).where(eq(ingredients.id, id));
		return { message: 'Ingredient deleted.' };
	}
};
