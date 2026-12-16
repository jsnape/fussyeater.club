import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { findActiveInviteByCode, redeemInviteForUser } from '#lib/server/households';
import { setActiveHouseholdCookie } from '#lib/server/auth/session';

export const load: PageServerLoad = async ({ params, locals }) => {
	const code = params.code.trim().toUpperCase();
	const found = locals.db ? await findActiveInviteByCode(locals.db, code) : null;

	return {
		code,
		valid: Boolean(found),
		householdName: found?.householdName ?? null
	};
};

export const actions: Actions = {
	default: async ({ params, locals, cookies, url }) => {
		if (!locals.db) {
			return fail(503, { error: 'Database is not available right now.' });
		}
		if (!locals.user) {
			throw redirect(303, `/login?next=${encodeURIComponent(url.pathname)}`);
		}

		const result = await redeemInviteForUser(locals.db, params.code, locals.user.id);
		if (!result.ok) {
			return fail(400, { error: result.error });
		}

		setActiveHouseholdCookie(cookies, result.householdId, url.protocol === 'https:');
		throw redirect(303, '/household');
	}
};
