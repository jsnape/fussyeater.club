import { fail, redirect } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import type { Actions, PageServerLoad } from './$types';
import { users } from '#lib/server/db/schema';
import { verifyPassword } from '#lib/server/auth/password';
import { createSession } from '#lib/server/auth/session';

const loginSchema = z.object({
	email: z.string().trim().email('Please enter a valid email address'),
	password: z.string().min(1, 'Please enter your password')
});

function safeRedirectTarget(next: string | null): string {
	if (!next || !next.startsWith('/') || next.startsWith('//')) {
		return '/household';
	}
	return next;
}

export const load: PageServerLoad = async ({ locals, url }) => {
	const next = safeRedirectTarget(url.searchParams.get('next'));
	if (locals.user) {
		throw redirect(303, next);
	}
	return {
		next,
		isLocalDev: url.hostname === 'localhost' || url.hostname === '127.0.0.1'
	};
};

export const actions: Actions = {
	default: async ({ request, locals, cookies, url }) => {
		if (!locals.db) {
			return fail(503, { error: 'Database is not available right now.', email: '' });
		}

		const formData = await request.formData();
		const raw = {
			email: String(formData.get('email') ?? ''),
			password: String(formData.get('password') ?? '')
		};
		const next = safeRedirectTarget(String(formData.get('next') ?? ''));

		const parsed = loginSchema.safeParse(raw);
		if (!parsed.success) {
			return fail(400, {
				error: parsed.error.issues[0]?.message ?? 'Invalid login details.',
				email: raw.email
			});
		}

		const email = parsed.data.email.toLowerCase();
		const rows = await locals.db
			.select()
			.from(users)
			.where(eq(users.email, email))
			.limit(1);

		const user = rows[0];
		if (!user) {
			return fail(400, {
				error: 'Incorrect email or password.',
				email: parsed.data.email
			});
		}

		const ok = await verifyPassword(parsed.data.password, user.passwordHash);
		if (!ok) {
			return fail(400, {
				error: 'Incorrect email or password.',
				email: parsed.data.email
			});
		}

		await createSession(locals.db, user.id, cookies, url.protocol === 'https:');
		throw redirect(303, next);
	}
};
