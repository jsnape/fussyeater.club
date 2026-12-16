import { sql, eq, count } from 'drizzle-orm';
import { env } from 'cloudflare:workers';
import type { PageServerLoad } from './$types';
import { recipes, ingredients } from '#lib/server/db/schema';

export const load: PageServerLoad = async ({ locals }) => {
	const startedAt = Date.now();
	let dbStatus: 'connected' | 'unavailable' | 'error' = 'unavailable';
	let dbLatencyMs = 0;
	let publicRecipeCount = 0;
	let ingredientCount = 0;

	if (locals.db) {
		try {
			await locals.db.run(sql`SELECT 1`);
			dbLatencyMs = Date.now() - startedAt;
			dbStatus = 'connected';

			const [recRes, ingRes] = await Promise.all([
				locals.db
					.select({ total: count() })
					.from(recipes)
					.where(eq(recipes.visibility, 'public')),
				locals.db.select({ total: count() }).from(ingredients)
			]);
			publicRecipeCount = Number(recRes[0]?.total ?? 0);
			ingredientCount = Number(ingRes[0]?.total ?? 0);
		} catch {
			dbLatencyMs = Date.now() - startedAt;
			dbStatus = 'error';
		}
	}

	const r2Configured = Boolean(env?.MEDIA_BUCKET);
	const emailConfigured = Boolean(env?.RESEND_API_KEY);

	return {
		checkedAt: new Date().toISOString(),
		dbStatus,
		dbLatencyMs,
		r2Configured,
		emailConfigured,
		publicRecipeCount,
		ingredientCount
	};
};
