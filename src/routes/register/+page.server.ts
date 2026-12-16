import { fail, redirect } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import type { Actions, PageServerLoad } from './$types';
import { users } from '#lib/server/db/schema';
import { hashPassword } from '#lib/server/auth/password';
import { createSession, setActiveHouseholdCookie } from '#lib/server/auth/session';
import {
	createHouseholdForUser,
	findActiveInviteByCode,
	redeemInviteForUser
} from '#lib/server/households';

const registerSchema = z
	.object({
		name: z.string().trim().min(1, 'Please enter your name').max(80),
		email: z.string().trim().email('Please enter a valid email address').max(160),
		password: z.string().min(8, 'Password must be at least 8 characters').max(128),
		mode: z.enum(['create', 'join']),
		householdName: z.string().trim().max(80).optional().default(''),
		inviteCode: z.string().trim().max(32).optional().default('')
	})
	.superRefine((data, ctx) => {
		if (data.mode === 'create' && data.householdName.length < 2) {
			ctx.addIssue({
				code: 'custom',
				path: ['householdName'],
				message: 'Please name your household (at least 2 characters).'
			});
		}
		if (data.mode === 'join' && data.inviteCode.length < 4) {
			ctx.addIssue({
				code: 'custom',
				path: ['inviteCode'],
				message: 'Please enter the household invite code.'
			});
		}
	});

export const load: PageServerLoad = async ({ locals, url }) => {
	if (locals.user) {
		throw redirect(303, '/household');
	}

	const inviteCode = url.searchParams.get('invite')?.trim().toUpperCase() ?? '';
	let invitedHouseholdName: string | null = null;

	if (inviteCode && locals.db) {
		const found = await findActiveInviteByCode(locals.db, inviteCode);
		invitedHouseholdName = found?.householdName ?? null;
	}

	return {
		inviteCode,
		invitedHouseholdName
	};
};

export const actions: Actions = {
	default: async ({ request, locals, cookies, url }) => {
		if (!locals.db) {
			return fail(503, { error: 'Database is not available right now.', values: undefined });
		}

		const formData = await request.formData();
		const raw = {
			name: String(formData.get('name') ?? ''),
			email: String(formData.get('email') ?? ''),
			password: String(formData.get('password') ?? ''),
			mode: String(formData.get('mode') ?? 'create'),
			householdName: String(formData.get('householdName') ?? ''),
			inviteCode: String(formData.get('inviteCode') ?? '')
		};

		const parsed = registerSchema.safeParse(raw);
		if (!parsed.success) {
			const first = parsed.error.issues[0];
			return fail(400, {
				error: first?.message ?? 'Please check your registration details.',
				values: {
					name: raw.name,
					email: raw.email,
					mode: raw.mode,
					householdName: raw.householdName,
					inviteCode: raw.inviteCode
				}
			});
		}

		const email = parsed.data.email.toLowerCase();
		const existingUser = await locals.db
			.select({ id: users.id })
			.from(users)
			.where(eq(users.email, email))
			.limit(1);

		if (existingUser.length > 0) {
			return fail(400, {
				error: 'An account with that email already exists. Try signing in instead.',
				values: {
					name: parsed.data.name,
					email: parsed.data.email,
					mode: parsed.data.mode,
					householdName: parsed.data.householdName,
					inviteCode: parsed.data.inviteCode
				}
			});
		}

		// Validate invite code BEFORE creating the user
		if (parsed.data.mode === 'join') {
			const validInvite = await findActiveInviteByCode(locals.db, parsed.data.inviteCode);
			if (!validInvite) {
				return fail(400, {
					error: 'That invite code is invalid, expired, or has already been used up.',
					values: {
						name: parsed.data.name,
						email: parsed.data.email,
						mode: parsed.data.mode,
						householdName: parsed.data.householdName,
						inviteCode: parsed.data.inviteCode
					}
				});
			}
		}

		const userId = `usr_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
		const passwordHash = await hashPassword(parsed.data.password);
		const now = Math.floor(Date.now() / 1000);

		await locals.db.insert(users).values({
			id: userId,
			email,
			name: parsed.data.name,
			passwordHash,
			role: 'user',
			createdAt: now
		});

		let activeHouseholdId: string;
		if (parsed.data.mode === 'create') {
			const hh = await createHouseholdForUser(
				locals.db,
				userId,
				parsed.data.name,
				parsed.data.householdName
			);
			activeHouseholdId = hh.id;
		} else {
			const joined = await redeemInviteForUser(locals.db, parsed.data.inviteCode, userId);
			if (!joined.ok) {
				return fail(400, { error: joined.error, values: undefined });
			}
			activeHouseholdId = joined.householdId;
		}

		const isSecure = url.protocol === 'https:';
		await createSession(locals.db, userId, cookies, isSecure);
		setActiveHouseholdCookie(cookies, activeHouseholdId, isSecure);

		throw redirect(303, '/household');
	}
};
