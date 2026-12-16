import { fail, redirect } from '@sveltejs/kit';
import { eq, and, gt, isNull } from 'drizzle-orm';
import { z } from 'zod';
import type { Actions, PageServerLoad } from './$types';
import { passwordResetTokens, users } from '#lib/server/db/schema';
import { hashPassword, sha256Hex } from '#lib/server/auth/password';
import { createSession, invalidateAllUserSessions } from '#lib/server/auth/session';

const resetSchema = z.object({
	password: z.string().min(8, 'New password must be at least 8 characters').max(128)
});

async function findValidToken(db: App.Locals['db'], rawToken: string) {
	if (!db) return null;
	const tokenHash = await sha256Hex(rawToken);
	const now = Math.floor(Date.now() / 1000);

	const rows = await db
		.select()
		.from(passwordResetTokens)
		.where(
			and(
				eq(passwordResetTokens.tokenHash, tokenHash),
				isNull(passwordResetTokens.usedAt),
				gt(passwordResetTokens.expiresAt, now)
			)
		)
		.limit(1);

	return rows[0] ?? null;
}

export const load: PageServerLoad = async ({ params, locals }) => {
	const record = await findValidToken(locals.db, params.token);
	return {
		valid: Boolean(record)
	};
};

export const actions: Actions = {
	default: async ({ request, params, locals, cookies, url }) => {
		if (!locals.db) {
			return fail(503, { error: 'Database is not available right now.' });
		}

		const record = await findValidToken(locals.db, params.token);
		if (!record) {
			return fail(400, { error: 'This reset link has expired or has already been used.' });
		}

		const formData = await request.formData();
		const parsed = resetSchema.safeParse({
			password: String(formData.get('password') ?? '')
		});
		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid password.' });
		}

		const newHash = await hashPassword(parsed.data.password);
		const now = Math.floor(Date.now() / 1000);

		await locals.db
			.update(users)
			.set({ passwordHash: newHash })
			.where(eq(users.id, record.userId));

		await locals.db
			.update(passwordResetTokens)
			.set({ usedAt: now })
			.where(eq(passwordResetTokens.tokenHash, record.tokenHash));

		await invalidateAllUserSessions(locals.db, record.userId);
		await createSession(locals.db, record.userId, cookies, url.protocol === 'https:');

		throw redirect(303, '/household');
	}
};
