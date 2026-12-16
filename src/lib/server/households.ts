import { eq, and } from 'drizzle-orm';
import type { Database } from '#lib/server/db';
import {
	households,
	householdMembers,
	householdInvites,
	eaterProfiles
} from '#lib/server/db/schema';
import { generateInviteCode } from './auth/password';

export function slugify(input: string): string {
	return (
		input
			.toLowerCase()
			.trim()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-+|-+$/g, '')
			.slice(0, 48) || 'household'
	);
}

export async function createHouseholdForUser(
	db: Database,
	userId: string,
	userName: string,
	householdName: string
): Promise<{ id: string; name: string; slug: string }> {
	const id = `hh_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
	const suffix = crypto.randomUUID().slice(0, 6);
	const slug = `${slugify(householdName)}-${suffix}`;
	const now = Math.floor(Date.now() / 1000);

	await db.insert(households).values({
		id,
		name: householdName.trim(),
		slug,
		createdBy: userId,
		createdAt: now
	});

	await db.insert(householdMembers).values({
		householdId: id,
		userId,
		role: 'owner',
		joinedAt: now
	});

	// Create an initial eater profile for the household creator so compatibility works immediately
	await db.insert(eaterProfiles).values({
		id: `ep_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
		householdId: id,
		name: userName.trim().split(/\s+/)[0] || 'Me',
		avatarEmoji: '',
		avatarColor: '#456482',
		notes: '',
		sortOrder: 0,
		createdAt: now
	});

	return { id, name: householdName.trim(), slug };
}

export async function findActiveInviteByCode(db: Database, rawCode: string) {
	const normalized = rawCode.trim().toUpperCase();
	if (!normalized) return null;

	const rows = await db
		.select({
			invite: householdInvites,
			householdName: households.name,
			householdSlug: households.slug
		})
		.from(householdInvites)
		.innerJoin(households, eq(householdInvites.householdId, households.id))
		.where(eq(householdInvites.code, normalized))
		.limit(1);

	const found = rows[0];
	if (!found) return null;

	const now = Math.floor(Date.now() / 1000);
	if (found.invite.revokedAt !== null) return null;
	if (found.invite.expiresAt <= now) return null;
	if (found.invite.useCount >= found.invite.maxUses) return null;

	return found;
}

export async function redeemInviteForUser(
	db: Database,
	rawCode: string,
	userId: string
): Promise<{ ok: true; householdId: string; householdName: string } | { ok: false; error: string }> {
	const found = await findActiveInviteByCode(db, rawCode);
	if (!found) {
		return { ok: false, error: 'That invite code is invalid, expired, or has been revoked.' };
	}

	const existing = await db
		.select()
		.from(householdMembers)
		.where(
			and(
				eq(householdMembers.householdId, found.invite.householdId),
				eq(householdMembers.userId, userId)
			)
		)
		.limit(1);

	if (existing.length === 0) {
		const now = Math.floor(Date.now() / 1000);
		await db.insert(householdMembers).values({
			householdId: found.invite.householdId,
			userId,
			role: 'member',
			joinedAt: now
		});

		await db
			.update(householdInvites)
			.set({ useCount: found.invite.useCount + 1 })
			.where(eq(householdInvites.id, found.invite.id));
	}

	return {
		ok: true,
		householdId: found.invite.householdId,
		householdName: found.householdName
	};
}

export async function createHouseholdInvite(
	db: Database,
	householdId: string,
	createdBy: string,
	expiresInDays = 7,
	maxUses = 5
) {
	const id = `inv_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
	const code = generateInviteCode();
	const now = Math.floor(Date.now() / 1000);
	const expiresAt = now + expiresInDays * 24 * 60 * 60;

	await db.insert(householdInvites).values({
		id,
		householdId,
		code,
		createdBy,
		expiresAt,
		maxUses,
		useCount: 0,
		revokedAt: null,
		createdAt: now
	});

	return { id, code, expiresAt, maxUses };
}
