import { json, error } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { mealPlanEntries } from '#lib/server/db/schema';
import { getVisibleRecipeBySlug } from '#lib/server/recipes';
import { eq } from 'drizzle-orm';
import { recipes } from '#lib/server/db/schema';

const createEntrySchema = z
	.object({
		planDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format'),
		mealSlot: z.enum(['breakfast', 'lunch', 'dinner', 'snack']),
		recipeId: z.string().trim().min(1).nullable().optional().default(null),
		recipeSlug: z.string().trim().min(1).nullable().optional().default(null),
		customTitle: z.string().trim().max(120).nullable().optional().default(null),
		servingsOverride: z.number().int().min(1).max(32).nullable().optional().default(null),
		absentMemberIds: z.array(z.string()).optional().default([]),
		guestCovers: z.number().int().min(0).max(20).optional().default(0),
		notes: z.string().trim().max(240).optional().default('')
	})
	.superRefine((data, ctx) => {
		if (!data.recipeId && !data.recipeSlug && !data.customTitle) {
			ctx.addIssue({
				code: 'custom',
				message: 'Provide a recipe or a custom meal title.'
			});
		}
	});

export const POST: RequestHandler = async ({ request, locals }) => {
	if (!locals.user || !locals.activeHousehold) {
		throw error(401, 'Please sign in to edit your meal plan.');
	}
	if (!locals.db) {
		throw error(503, 'Database unavailable.');
	}

	const body = await request.json().catch(() => null);
	const parsed = createEntrySchema.safeParse(body);
	if (!parsed.success) {
		throw error(400, parsed.error.issues[0]?.message ?? 'Invalid meal plan entry.');
	}

	let resolvedRecipeId = parsed.data.recipeId;
	let recipeTitle: string | null = null;
	let recipeSlug: string | null = null;
	let recipeServings: number | null = null;

	if (!resolvedRecipeId && parsed.data.recipeSlug) {
		const found = await getVisibleRecipeBySlug(
			locals.db,
			parsed.data.recipeSlug,
			locals.activeHousehold.id
		);
		if (!found) throw error(404, 'Recipe not found.');
		resolvedRecipeId = found.id;
		recipeTitle = found.title;
		recipeSlug = found.slug;
		recipeServings = found.servings;
	} else if (resolvedRecipeId) {
		const rows = await locals.db
			.select()
			.from(recipes)
			.where(eq(recipes.id, resolvedRecipeId))
			.limit(1);
		const rec = rows[0];
		if (!rec || (rec.visibility === 'household' && rec.householdId !== locals.activeHousehold.id)) {
			throw error(404, 'Recipe not found.');
		}
		recipeTitle = rec.title;
		recipeSlug = rec.slug;
		recipeServings = rec.servings;
	}

	const id = `mp_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
	const now = Math.floor(Date.now() / 1000);

	await locals.db.insert(mealPlanEntries).values({
		id,
		householdId: locals.activeHousehold.id,
		planDate: parsed.data.planDate,
		mealSlot: parsed.data.mealSlot,
		recipeId: resolvedRecipeId,
		customTitle: resolvedRecipeId ? null : parsed.data.customTitle,
		servingsOverride: parsed.data.servingsOverride ?? recipeServings,
		absentMemberIdsJson: parsed.data.absentMemberIds,
		guestCovers: parsed.data.guestCovers,
		notes: parsed.data.notes,
		createdAt: now
	});

	return json({
		id,
		planDate: parsed.data.planDate,
		mealSlot: parsed.data.mealSlot,
		recipeId: resolvedRecipeId,
		recipeSlug,
		recipeTitle,
		customTitle: resolvedRecipeId ? null : parsed.data.customTitle,
		servingsOverride: parsed.data.servingsOverride ?? recipeServings,
		absentMemberIds: parsed.data.absentMemberIds,
		guestCovers: parsed.data.guestCovers,
		notes: parsed.data.notes
	});
};
