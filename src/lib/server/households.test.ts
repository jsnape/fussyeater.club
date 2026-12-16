import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { eq } from 'drizzle-orm';
import { createTestD1 } from './db/test-d1';
import { users, householdInvites, eaterProfiles } from './db/schema';
import {
	slugify,
	createHouseholdForUser,
	createHouseholdInvite,
	findActiveInviteByCode,
	redeemInviteForUser
} from './households';

describe('households service (in-memory D1)', () => {
	let testDb: ReturnType<typeof createTestD1>;

	beforeEach(async () => {
		testDb = createTestD1();
		const now = Math.floor(Date.now() / 1000);
		await testDb.db.insert(users).values([
			{
				id: 'u1',
				email: 'owner@example.com',
				name: 'Alex Smith',
				passwordHash: 'hash',
				role: 'user',
				createdAt: now
			},
			{
				id: 'u2',
				email: 'partner@example.com',
				name: 'Jamie',
				passwordHash: 'hash',
				role: 'user',
				createdAt: now
			}
		]);
	});

	afterEach(() => {
		testDb.close();
	});

	it('slugifies household names with safe fallback', () => {
		expect(slugify("The Smith's Kitchen!")).toBe('the-smith-s-kitchen');
		expect(slugify('   !!!   ')).toBe('household');
	});

	it('creates a household with starter eater profile and handles invite lifecycle', async () => {
		const hh = await createHouseholdForUser(testDb.db, 'u1', 'Alex Smith', 'Sunny Kitchen');
		expect(hh.name).toBe('Sunny Kitchen');
		expect(hh.slug).toMatch(/^sunny-kitchen-/);

		const eaters = await testDb.db
			.select()
			.from(eaterProfiles)
			.where(eq(eaterProfiles.householdId, hh.id));
		expect(eaters).toHaveLength(1);
		expect(eaters[0].name).toBe('Alex');

		// Empty / unknown invite codes return null
		expect(await findActiveInviteByCode(testDb.db, '   ')).toBeNull();
		expect(await findActiveInviteByCode(testDb.db, 'NOPE-1234')).toBeNull();

		// Create & redeem invite
		const inv = await createHouseholdInvite(testDb.db, hh.id, 'u1', 7, 1);
		const found = await findActiveInviteByCode(testDb.db, inv.code.toLowerCase());
		expect(found?.householdName).toBe('Sunny Kitchen');

		const joined = await redeemInviteForUser(testDb.db, inv.code, 'u2');
		expect(joined).toEqual({
			ok: true,
			householdId: hh.id,
			householdName: 'Sunny Kitchen'
		});

		// Max uses (1) reached -> now inactive
		expect(await findActiveInviteByCode(testDb.db, inv.code)).toBeNull();
		const exhausted = await redeemInviteForUser(testDb.db, inv.code, 'u2');
		expect(exhausted.ok).toBe(false);

		// Already a member redeeming a fresh invite succeeds idempotently without incrementing useCount
		const inv2 = await createHouseholdInvite(testDb.db, hh.id, 'u1', 7, 5);
		const rejoin = await redeemInviteForUser(testDb.db, inv2.code, 'u2');
		expect(rejoin.ok).toBe(true);

		// Revoked invite is inactive
		await testDb.db
			.update(householdInvites)
			.set({ revokedAt: Math.floor(Date.now() / 1000) })
			.where(eq(householdInvites.id, inv2.id));
		expect(await findActiveInviteByCode(testDb.db, inv2.code)).toBeNull();

		// Expired invite is inactive
		const inv3 = await createHouseholdInvite(testDb.db, hh.id, 'u1', -1, 5);
		expect(await findActiveInviteByCode(testDb.db, inv3.code)).toBeNull();
	});
});
