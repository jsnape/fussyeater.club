import { fail } from '@sveltejs/kit';
import { eq, and, ne } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { requireAuth } from '#lib/server/auth/guards';
import { hashPassword, verifyPassword } from '#lib/server/auth/password';
import { users, sessions } from '#lib/server/db/schema';

export const load: PageServerLoad = async ({ locals, url }) => {
	const user = requireAuth(locals, url.pathname);
	return {
		user,
		households: locals.households,
		activeHousehold: locals.activeHousehold
	};
};

export const actions: Actions = {
	updateProfile: async ({ request, locals, url }) => {
		const user = requireAuth(locals, url.pathname);
		if (!locals.db) return fail(503, { profileError: 'Database unavailable.' });

		const formData = await request.formData();
		const name = String(formData.get('name') ?? '').trim();

		if (name.length < 2 || name.length > 80) {
			return fail(400, { profileError: 'Please enter a name between 2 and 80 characters.' });
		}

		await locals.db.update(users).set({ name }).where(eq(users.id, user.id));
		return { profileSaved: true };
	},

	changePassword: async ({ request, locals, url }) => {
		const user = requireAuth(locals, url.pathname);
		if (!locals.db) return fail(503, { passwordError: 'Database unavailable.' });

		const formData = await request.formData();
		const currentPassword = String(formData.get('currentPassword') ?? '');
		const newPassword = String(formData.get('newPassword') ?? '');
		const confirmPassword = String(formData.get('confirmPassword') ?? '');

		if (!currentPassword || !newPassword) {
			return fail(400, { passwordError: 'Please fill in all password fields.' });
		}
		if (newPassword.length < 8) {
			return fail(400, { passwordError: 'New password must be at least 8 characters.' });
		}
		if (newPassword !== confirmPassword) {
			return fail(400, { passwordError: 'New passwords do not match.' });
		}

		const rows = await locals.db
			.select({ passwordHash: users.passwordHash })
			.from(users)
			.where(eq(users.id, user.id))
			.limit(1);

		const existing = rows[0];
		if (!existing) {
			return fail(404, { passwordError: 'Account not found.' });
		}

		const valid = await verifyPassword(currentPassword, existing.passwordHash);
		if (!valid) {
			return fail(400, { passwordError: 'Current password is incorrect.' });
		}

		const nextHash = await hashPassword(newPassword);
		await locals.db.update(users).set({ passwordHash: nextHash }).where(eq(users.id, user.id));

		// Invalidate other sessions while keeping the current session signed in
		if (locals.session) {
			await locals.db
				.delete(sessions)
				.where(and(eq(sessions.userId, user.id), ne(sessions.idHash, locals.session.idHash)));
		}

		return { passwordSaved: true };
	}
};
