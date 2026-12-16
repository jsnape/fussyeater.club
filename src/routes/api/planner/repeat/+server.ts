import { json, error } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { copyPreviousWeekPlan } from '#lib/server/planner';

const repeatSchema = z.object({
	weekStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid week start date')
});

export const POST: RequestHandler = async ({ request, locals }) => {
	if (!locals.user || !locals.activeHousehold) {
		throw error(401, 'Please sign in.');
	}
	if (!locals.db) throw error(503, 'Database unavailable.');

	const body = await request.json().catch(() => null);
	const parsed = repeatSchema.safeParse(body);
	if (!parsed.success) {
		throw error(400, parsed.error.issues[0]?.message ?? 'Invalid request.');
	}

	const result = await copyPreviousWeekPlan(
		locals.db,
		locals.activeHousehold.id,
		parsed.data.weekStart
	);

	return json(result);
};
