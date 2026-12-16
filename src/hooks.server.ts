import type { Handle } from '@sveltejs/kit/hooks';
import { env } from 'cloudflare:workers';
import { createDb } from '#lib/server/db';
import { validateSession } from '#lib/server/auth/session';

export const handle: Handle = async ({ event, resolve }) => {
	event.locals.user = null;
	event.locals.session = null;
	event.locals.households = [];
	event.locals.activeHousehold = null;

	if (env?.DB) {
		const db = createDb(env.DB);
		event.locals.db = db;

		const isSecure = event.url.protocol === 'https:';
		try {
			const validated = await validateSession(db, event.cookies, isSecure);
			if (validated) {
				event.locals.user = validated.user;
				event.locals.session = validated.session;
				event.locals.households = validated.households;
				event.locals.activeHousehold = validated.activeHousehold;
			}
		} catch (err) {
			console.warn('Session validation skipped (DB may need migration):', err);
		}
	}

	return resolve(event);
};
