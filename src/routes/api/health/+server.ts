import { json } from '@sveltejs/kit';
import { sql } from 'drizzle-orm';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals }) => {
	const startedAt = Date.now();

	if (!locals.db) {
		return json(
			{
				status: 'degraded',
				service: 'fussy-eater',
				db: 'unavailable',
				latencyMs: Date.now() - startedAt,
				timestamp: new Date().toISOString()
			},
			{ status: 503 }
		);
	}

	try {
		await locals.db.run(sql`SELECT 1`);
		return json({
			status: 'ok',
			service: 'fussy-eater',
			db: 'connected',
			latencyMs: Date.now() - startedAt,
			timestamp: new Date().toISOString()
		});
	} catch {
		return json(
			{
				status: 'error',
				service: 'fussy-eater',
				db: 'error',
				latencyMs: Date.now() - startedAt,
				timestamp: new Date().toISOString()
			},
			{ status: 503 }
		);
	}
};
