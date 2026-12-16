import { fail, redirect } from '@sveltejs/kit';
import { eq, and, asc, desc, isNull, gt } from 'drizzle-orm';
import { z } from 'zod';
import type { Actions, PageServerLoad } from './$types';
import {
	households,
	householdMembers,
	householdInvites,
	users,
	eaterProfiles,
	eaterPreferences,
	ingredients
} from '#lib/server/db/schema';
import { requireAuth } from '#lib/server/auth/guards';
import { setActiveHouseholdCookie } from '#lib/server/auth/session';
import {
	createHouseholdForUser,
	createHouseholdInvite,
	redeemInviteForUser
} from '#lib/server/households';
import { sendEmail, getAppUrl } from '#lib/server/email';
import { normalizeAllergen } from '#lib/domain/allergens';

const eaterSchema = z.object({
	name: z.string().trim().min(1, 'Please enter a name').max(60),
	avatarColor: z
		.string()
		.regex(/^#[0-9a-fA-F]{6}$/)
		.default('#456482'),
	notes: z.string().trim().max(240).optional().default('')
});

const preferenceSchema = z.object({
	eaterProfileId: z.string().min(1),
	kind: z.enum(['allergy', 'dislike', 'texture_avoid', 'safe_food']),
	value: z.string().trim().min(1, 'Please enter a food, allergen, or texture').max(80),
	allergySeverity: z.enum(['severe', 'moderate', 'mild']).optional().default('severe')
});

export const load: PageServerLoad = async ({ locals, url }) => {
	const user = requireAuth(locals, url.pathname);
	const db = locals.db;
	const active = locals.activeHousehold;

	if (!db || !active) {
		return {
			members: [],
			invites: [],
			eaters: [],
			canonicalIngredients: []
		};
	}

	const now = Math.floor(Date.now() / 1000);

	const [memberRows, inviteRows, profileRows, prefRows, ingRows] = await Promise.all([
		db
			.select({
				userId: users.id,
				name: users.name,
				email: users.email,
				role: householdMembers.role,
				joinedAt: householdMembers.joinedAt
			})
			.from(householdMembers)
			.innerJoin(users, eq(householdMembers.userId, users.id))
			.where(eq(householdMembers.householdId, active.id))
			.orderBy(asc(householdMembers.joinedAt)),
		active.role === 'owner'
			? db
					.select()
					.from(householdInvites)
					.where(
						and(
							eq(householdInvites.householdId, active.id),
							isNull(householdInvites.revokedAt),
							gt(householdInvites.expiresAt, now)
						)
					)
					.orderBy(desc(householdInvites.createdAt))
			: Promise.resolve([]),
		db
			.select()
			.from(eaterProfiles)
			.where(eq(eaterProfiles.householdId, active.id))
			.orderBy(asc(eaterProfiles.sortOrder), asc(eaterProfiles.createdAt)),
		db.select().from(eaterPreferences).orderBy(asc(eaterPreferences.createdAt)),
		db.select({ id: ingredients.id, slug: ingredients.slug, name: ingredients.name }).from(ingredients).orderBy(asc(ingredients.name))
	]);

	const eaters = profileRows.map((profile) => ({
		...profile,
		preferences: prefRows.filter((p) => p.eaterProfileId === profile.id)
	}));

	return {
		currentUserId: user.id,
		members: memberRows,
		invites: inviteRows,
		eaters,
		canonicalIngredients: ingRows,
		appOrigin: getAppUrl(url.origin)
	};
};

export const actions: Actions = {
	switchHousehold: async ({ request, locals, cookies, url }) => {
		requireAuth(locals, url.pathname);
		const formData = await request.formData();
		const householdId = String(formData.get('householdId') ?? '');
		const allowed = locals.households.some((h) => h.id === householdId);
		if (!allowed) {
			return fail(403, { error: 'You do not belong to that household.' });
		}
		setActiveHouseholdCookie(cookies, householdId, url.protocol === 'https:');
		throw redirect(303, '/household');
	},

	createHousehold: async ({ request, locals, cookies, url }) => {
		const user = requireAuth(locals, url.pathname);
		if (!locals.db) return fail(503, { error: 'Database unavailable.' });

		const formData = await request.formData();
		const name = String(formData.get('name') ?? '').trim();
		if (name.length < 2 || name.length > 80) {
			return fail(400, { error: 'Household name must be between 2 and 80 characters.' });
		}

		const hh = await createHouseholdForUser(locals.db, user.id, user.name, name);
		setActiveHouseholdCookie(cookies, hh.id, url.protocol === 'https:');
		throw redirect(303, '/household');
	},

	joinHousehold: async ({ request, locals, cookies, url }) => {
		const user = requireAuth(locals, url.pathname);
		if (!locals.db) return fail(503, { error: 'Database unavailable.' });

		const formData = await request.formData();
		const code = String(formData.get('code') ?? '').trim();
		const joined = await redeemInviteForUser(locals.db, code, user.id);
		if (!joined.ok) {
			return fail(400, { error: joined.error });
		}

		setActiveHouseholdCookie(cookies, joined.householdId, url.protocol === 'https:');
		throw redirect(303, '/household');
	},

	renameHousehold: async ({ request, locals, url }) => {
		requireAuth(locals, url.pathname);
		if (!locals.db || !locals.activeHousehold) return fail(400, { error: 'No active household.' });
		if (locals.activeHousehold.role !== 'owner') {
			return fail(403, { error: 'Only household owners can rename the household.' });
		}

		const formData = await request.formData();
		const name = String(formData.get('name') ?? '').trim();
		if (name.length < 2 || name.length > 80) {
			return fail(400, { error: 'Household name must be between 2 and 80 characters.' });
		}

		await locals.db
			.update(households)
			.set({ name })
			.where(eq(households.id, locals.activeHousehold.id));

		return { message: 'Household renamed.' };
	},

	createEater: async ({ request, locals, url }) => {
		requireAuth(locals, url.pathname);
		if (!locals.db || !locals.activeHousehold) return fail(400, { error: 'No active household.' });

		const formData = await request.formData();
		const parsed = eaterSchema.safeParse({
			name: String(formData.get('name') ?? ''),
			avatarColor: String(formData.get('avatarColor') ?? '#456482'),
			notes: String(formData.get('notes') ?? '')
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid eater details.' });
		}

		const existing = await locals.db
			.select({ id: eaterProfiles.id })
			.from(eaterProfiles)
			.where(eq(eaterProfiles.householdId, locals.activeHousehold.id));

		const now = Math.floor(Date.now() / 1000);
		await locals.db.insert(eaterProfiles).values({
			id: `ep_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
			householdId: locals.activeHousehold.id,
			name: parsed.data.name,
			avatarEmoji: '',
			avatarColor: parsed.data.avatarColor,
			notes: parsed.data.notes,
			sortOrder: existing.length,
			createdAt: now
		});

		return { message: `Added ${parsed.data.name} to the table.` };
	},

	updateEater: async ({ request, locals, url }) => {
		requireAuth(locals, url.pathname);
		if (!locals.db || !locals.activeHousehold) return fail(400, { error: 'No active household.' });

		const formData = await request.formData();
		const eaterId = String(formData.get('eaterId') ?? '');
		const parsed = eaterSchema.safeParse({
			name: String(formData.get('name') ?? ''),
			avatarColor: String(formData.get('avatarColor') ?? '#456482'),
			notes: String(formData.get('notes') ?? '')
		});

		if (!eaterId || !parsed.success) {
			return fail(400, { error: parsed.error?.issues[0]?.message ?? 'Invalid eater update.' });
		}

		await locals.db
			.update(eaterProfiles)
			.set({
				name: parsed.data.name,
				avatarColor: parsed.data.avatarColor,
				notes: parsed.data.notes
			})
			.where(
				and(
					eq(eaterProfiles.id, eaterId),
					eq(eaterProfiles.householdId, locals.activeHousehold.id)
				)
			);

		return { message: `Updated ${parsed.data.name}.` };
	},

	deleteEater: async ({ request, locals, url }) => {
		requireAuth(locals, url.pathname);
		if (!locals.db || !locals.activeHousehold) return fail(400, { error: 'No active household.' });

		const formData = await request.formData();
		const eaterId = String(formData.get('eaterId') ?? '');
		if (!eaterId) return fail(400, { error: 'Missing eater ID.' });

		await locals.db
			.delete(eaterProfiles)
			.where(
				and(
					eq(eaterProfiles.id, eaterId),
					eq(eaterProfiles.householdId, locals.activeHousehold.id)
				)
			);

		return { message: 'Removed eater profile.' };
	},

	addPreference: async ({ request, locals, url }) => {
		requireAuth(locals, url.pathname);
		if (!locals.db || !locals.activeHousehold) return fail(400, { error: 'No active household.' });

		const formData = await request.formData();
		const parsed = preferenceSchema.safeParse({
			eaterProfileId: String(formData.get('eaterProfileId') ?? ''),
			kind: String(formData.get('kind') ?? 'dislike'),
			value: String(formData.get('value') ?? ''),
			allergySeverity: String(formData.get('allergySeverity') || 'severe')
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid preference.' });
		}

		// Verify profile belongs to active household
		const profile = await locals.db
			.select({ id: eaterProfiles.id })
			.from(eaterProfiles)
			.where(
				and(
					eq(eaterProfiles.id, parsed.data.eaterProfileId),
					eq(eaterProfiles.householdId, locals.activeHousehold.id)
				)
			)
			.limit(1);

		if (profile.length === 0) {
			return fail(403, { error: 'Eater profile not found in your household.' });
		}

		// Try to match canonical ingredient automatically
		const normalizedVal = parsed.data.value.toLowerCase();
		const allIngs = await locals.db.select().from(ingredients);
		const matchedIng = allIngs.find(
			(i) => i.name.toLowerCase() === normalizedVal || i.slug === normalizedVal
		);

		const now = Math.floor(Date.now() / 1000);
		const normalizedValue =
			parsed.data.kind === 'allergy'
				? normalizeAllergen(parsed.data.value)
				: parsed.data.value.toLowerCase();

		await locals.db.insert(eaterPreferences).values({
			id: `pref_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
			eaterProfileId: parsed.data.eaterProfileId,
			kind: parsed.data.kind,
			value: normalizedValue,
			ingredientId: matchedIng?.id ?? null,
			severity: parsed.data.kind === 'allergy' ? 'hard' : 'soft',
			allergySeverity: parsed.data.kind === 'allergy' ? parsed.data.allergySeverity : null,
			note: '',
			createdAt: now
		});

		return { message: 'Preference saved.' };
	},

	deletePreference: async ({ request, locals, url }) => {
		requireAuth(locals, url.pathname);
		if (!locals.db || !locals.activeHousehold) return fail(400, { error: 'No active household.' });

		const formData = await request.formData();
		const prefId = String(formData.get('prefId') ?? '');
		if (!prefId) return fail(400, { error: 'Missing preference ID.' });

		const rows = await locals.db
			.select({
				prefId: eaterPreferences.id,
				householdId: eaterProfiles.householdId
			})
			.from(eaterPreferences)
			.innerJoin(eaterProfiles, eq(eaterPreferences.eaterProfileId, eaterProfiles.id))
			.where(eq(eaterPreferences.id, prefId))
			.limit(1);

		if (!rows[0] || rows[0].householdId !== locals.activeHousehold.id) {
			return fail(403, { error: 'Preference not found in your household.' });
		}

		await locals.db.delete(eaterPreferences).where(eq(eaterPreferences.id, prefId));
		return { message: 'Preference removed.' };
	},

	createInvite: async ({ locals, url }) => {
		const user = requireAuth(locals, url.pathname);
		if (!locals.db || !locals.activeHousehold) return fail(400, { error: 'No active household.' });
		if (locals.activeHousehold.role !== 'owner') {
			return fail(403, { error: 'Only household owners can generate invite codes.' });
		}

		const invite = await createHouseholdInvite(locals.db, locals.activeHousehold.id, user.id, 7, 5);
		return { message: `Invite code ${invite.code} created.`, newInviteCode: invite.code };
	},

	emailInvite: async ({ request, locals, url }) => {
		const user = requireAuth(locals, url.pathname);
		if (!locals.db || !locals.activeHousehold) return fail(400, { error: 'No active household.' });
		if (locals.activeHousehold.role !== 'owner') {
			return fail(403, { error: 'Only household owners can send invites.' });
		}

		const formData = await request.formData();
		const toEmail = String(formData.get('email') ?? '').trim();
		const emailCheck = z.string().email().safeParse(toEmail);
		if (!emailCheck.success) {
			return fail(400, { error: 'Please enter a valid email address to invite.' });
		}

		const invite = await createHouseholdInvite(locals.db, locals.activeHousehold.id, user.id, 7, 1);
		const joinUrl = `${getAppUrl(url.origin)}/join/${invite.code}`;

		const sent = await sendEmail({
			to: toEmail,
			subject: `${user.name} invited you to ${locals.activeHousehold.name} on Fussy Eater Club`,
			text: `${user.name} invited you to join "${locals.activeHousehold.name}" on Fussy Eater Club.\n\nAccept the invite (valid 7 days):\n${joinUrl}\n\nOr enter code: ${invite.code}`,
			html: `<p><strong>${user.name}</strong> invited you to join <strong>${locals.activeHousehold.name}</strong> on Fussy Eater Club.</p><p><a href="${joinUrl}">Join household</a> (code: <code>${invite.code}</code>)</p>`
		});

		return {
			message:
				sent.provider === 'resend'
					? `Invite emailed to ${toEmail}.`
					: `Invite created (${invite.code}) and logged to dev console (Resend key not configured yet).`
		};
	},

	revokeInvite: async ({ request, locals, url }) => {
		requireAuth(locals, url.pathname);
		if (!locals.db || !locals.activeHousehold) return fail(400, { error: 'No active household.' });
		if (locals.activeHousehold.role !== 'owner') {
			return fail(403, { error: 'Only household owners can revoke invites.' });
		}

		const formData = await request.formData();
		const inviteId = String(formData.get('inviteId') ?? '');
		const now = Math.floor(Date.now() / 1000);

		await locals.db
			.update(householdInvites)
			.set({ revokedAt: now })
			.where(
				and(
					eq(householdInvites.id, inviteId),
					eq(householdInvites.householdId, locals.activeHousehold.id)
				)
			);

		return { message: 'Invite revoked.' };
	},

	updateMemberRole: async ({ request, locals, url }) => {
		requireAuth(locals, url.pathname);
		if (!locals.db || !locals.activeHousehold) return fail(400, { error: 'No active household.' });
		if (locals.activeHousehold.role !== 'owner') {
			return fail(403, { error: 'Only household owners can change member roles.' });
		}

		const formData = await request.formData();
		const targetUserId = String(formData.get('userId') ?? '');
		const nextRole = String(formData.get('role') ?? '');
		if (nextRole !== 'owner' && nextRole !== 'member') {
			return fail(400, { error: 'Invalid role.' });
		}

		// Prevent demoting the last remaining owner
		if (nextRole === 'member') {
			const owners = await locals.db
				.select({ userId: householdMembers.userId })
				.from(householdMembers)
				.where(
					and(
						eq(householdMembers.householdId, locals.activeHousehold.id),
						eq(householdMembers.role, 'owner')
					)
				);
			if (owners.length <= 1 && owners[0]?.userId === targetUserId) {
				return fail(400, { error: 'A household must keep at least one owner.' });
			}
		}

		await locals.db
			.update(householdMembers)
			.set({ role: nextRole })
			.where(
				and(
					eq(householdMembers.householdId, locals.activeHousehold.id),
					eq(householdMembers.userId, targetUserId)
				)
			);

		return { message: 'Member role updated.' };
	},

	removeMember: async ({ request, locals, url }) => {
		const user = requireAuth(locals, url.pathname);
		if (!locals.db || !locals.activeHousehold) return fail(400, { error: 'No active household.' });
		if (locals.activeHousehold.role !== 'owner') {
			return fail(403, { error: 'Only household owners can remove members.' });
		}

		const formData = await request.formData();
		const targetUserId = String(formData.get('userId') ?? '');
		if (targetUserId === user.id) {
			return fail(400, { error: 'You cannot remove yourself here.' });
		}

		await locals.db
			.delete(householdMembers)
			.where(
				and(
					eq(householdMembers.householdId, locals.activeHousehold.id),
					eq(householdMembers.userId, targetUserId)
				)
			);

		return { message: 'Member removed from household.' };
	}
};
