import { fail } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import type { Actions } from './$types';
import { users, passwordResetTokens } from '#lib/server/db/schema';
import { generateRandomToken, sha256Hex } from '#lib/server/auth/password';
import { sendEmail, getAppUrl } from '#lib/server/email';

const requestSchema = z.object({
	email: z.string().trim().email('Please enter a valid email address')
});

export const actions: Actions = {
	default: async ({ request, locals, url }) => {
		if (!locals.db) {
			return fail(503, { error: 'Database is not available right now.' });
		}

		const formData = await request.formData();
		const parsed = requestSchema.safeParse({
			email: String(formData.get('email') ?? '')
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid email.' });
		}

		const email = parsed.data.email.toLowerCase();
		const rows = await locals.db
			.select({ id: users.id, name: users.name, email: users.email })
			.from(users)
			.where(eq(users.email, email))
			.limit(1);

		const user = rows[0];
		let devResetLink: string | null = null;

		if (user) {
			const rawToken = generateRandomToken(32);
			const tokenHash = await sha256Hex(rawToken);
			const now = Math.floor(Date.now() / 1000);
			const expiresAt = now + 60 * 60; // 1 hour

			await locals.db.insert(passwordResetTokens).values({
				tokenHash,
				userId: user.id,
				expiresAt,
				usedAt: null,
				createdAt: now
			});

			const resetUrl = `${getAppUrl(url.origin)}/reset-password/${rawToken}`;
			const emailRes = await sendEmail({
				to: user.email,
				subject: 'Reset your Fussy Eater Club password',
				text: `Hi ${user.name},\n\nReset your password using the link below (valid for 1 hour):\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`,
				html: `<p>Hi ${user.name},</p><p>Click below to set a new password (valid for 1 hour):</p><p><a href="${resetUrl}">${resetUrl}</a></p><p>If you did not request this, you can safely ignore this email.</p>`
			});

			if (
				emailRes.provider === 'dev-console' &&
				(url.hostname === 'localhost' || url.hostname === '127.0.0.1')
			) {
				devResetLink = `/reset-password/${rawToken}`;
			}
		}

		return {
			sent: true,
			devResetLink
		};
	}
};
