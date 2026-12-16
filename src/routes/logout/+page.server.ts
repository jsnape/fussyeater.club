import { redirect } from '@sveltejs/kit';
import type { Actions } from './$types';
import { invalidateSession } from '#lib/server/auth/session';

export const actions: Actions = {
	default: async ({ locals, cookies }) => {
		if (locals.db && locals.session) {
			await invalidateSession(locals.db, locals.session.idHash, cookies);
		}
		throw redirect(303, '/');
	}
};
