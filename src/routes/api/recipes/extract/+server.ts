import { json, error } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { fetchAndExtractRecipe } from '#lib/server/recipe-extractor';

const extractSchema = z.object({
	url: z.string().trim().min(1, 'Please enter a recipe URL.')
});

export const POST: RequestHandler = async ({ request, locals }) => {
	if (!locals.user || !locals.activeHousehold) {
		throw error(401, 'Please sign in to import recipes.');
	}

	const body = await request.json().catch(() => null);
	const parsed = extractSchema.safeParse(body);
	if (!parsed.success) {
		throw error(400, parsed.error.issues[0]?.message ?? 'Invalid URL.');
	}

	const result = await fetchAndExtractRecipe(parsed.data.url);
	if (!result.ok) {
		return json({ ok: false, error: result.error }, { status: 422 });
	}

	return json({
		ok: true,
		structured: result.structured,
		recipe: result.recipe
	});
};
