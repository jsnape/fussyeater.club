import { json, error } from '@sveltejs/kit';
import { eq, and } from 'drizzle-orm';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { mealPlanEntries } from '#lib/server/db/schema';

const patchEntrySchema = z.object({
	planDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
	mealSlot: z.enum(['breakfast', 'lunch', 'dinner', 'snack']).optional(),
	servingsOverride: z.number().int().min(1).max(32).nullable().optional(),
	absentMemberIds: z.array(z.string()).optional(),
	guestCovers: z.number().int().min(0).max(20).optional(),
	notes: z.string().trim().max(240).optional()
});

export const PATCH: RequestHandler = async ({ params, request, locals }) => {
	if (!locals.user || !locals.activeHousehold) {
		throw error(401, 'Please sign in.');
	}
	if (!locals.db) throw error(503, 'Database unavailable.');

	const body = await request.json().catch(() => null);
	const parsed = patchEntrySchema.safeParse(body);
	if (!parsed.success) {
		throw error(400, parsed.error.issues[0]?.message ?? 'Invalid update.');
	}

	const existing = await locals.db
		.select()
		.from(mealPlanEntries)
		.where(
			and(
				eq(mealPlanEntries.id, params.id),
				eq(mealPlanEntries.householdId, locals.activeHousehold.id)
			)
		)
		.limit(1);

	if (!existing[0]) {
		throw error(404, 'Meal plan entry not found.');
	}

	await locals.db
		.update(mealPlanEntries)
		.set({
			...(parsed.data.planDate !== undefined ? { planDate: parsed.data.planDate } : {}),
			...(parsed.data.mealSlot !== undefined ? { mealSlot: parsed.data.mealSlot } : {}),
			...(parsed.data.servingsOverride !== undefined
				? { servingsOverride: parsed.data.servingsOverride }
				: {}),
			...(parsed.data.absentMemberIds !== undefined
				? { absentMemberIdsJson: parsed.data.absentMemberIds }
				: {}),
			...(parsed.data.guestCovers !== undefined
				? { guestCovers: parsed.data.guestCovers }
				: {}),
			...(parsed.data.notes !== undefined ? { notes: parsed.data.notes } : {})
		})
		.where(eq(mealPlanEntries.id, params.id));

	return json({ ok: true });
};

export const DELETE: RequestHandler = async ({ params, locals }) => {
	if (!locals.user || !locals.activeHousehold) {
		throw error(401, 'Please sign in.');
	}
	if (!locals.db) throw error(503, 'Database unavailable.');

	await locals.db
		.delete(mealPlanEntries)
		.where(
			and(
				eq(mealPlanEntries.id, params.id),
				eq(mealPlanEntries.householdId, locals.activeHousehold.id)
			)
		);

	return json({ ok: true });
};
