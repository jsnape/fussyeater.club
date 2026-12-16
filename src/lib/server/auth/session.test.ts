import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import type { Cookies } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { createTestD1 } from '../db/test-d1';
import { users, households, householdMembers, sessions } from '../db/schema';
import {
	createSession,
	validateSession,
	invalidateSession,
	invalidateAllUserSessions,
	setActiveHouseholdCookie,
	SESSION_COOKIE_NAME,
	HOUSEHOLD_COOKIE_NAME
} from './session';

function createMockCookies(): Cookies {
	const store = new Map<string, string>();
	return {
		get: (name: string) => store.get(name),
		getAll: () => Array.from(store.entries()).map(([name, value]) => ({ name, value })),
		set: (name: string, value: string) => {
			store.set(name, value);
		},
		delete: (name: string) => {
			store.delete(name);
		},
		serialize: (name: string, value: string) => `${name}=${value}`
	} as unknown as Cookies;
}

describe('auth sessions (in-memory D1)', () => {
	let testDb: ReturnType<typeof createTestD1>;

	beforeEach(async () => {
		testDb = createTestD1();
		const now = Math.floor(Date.now() / 1000);
		await testDb.db.insert(users).values({
			id: 'u1',
			email: 'sam@example.com',
			name: 'Sam',
			passwordHash: 'hash',
			role: 'admin',
			createdAt: now
		});
		await testDb.db.insert(households).values([
			{ id: 'hh1', name: 'First Home', slug: 'first-home', createdBy: 'u1', createdAt: now },
			{ id: 'hh2', name: 'Second Home', slug: 'second-home', createdBy: 'u1', createdAt: now }
		]);
		await testDb.db.insert(householdMembers).values([
			{ householdId: 'hh1', userId: 'u1', role: 'owner', joinedAt: now },
			{ householdId: 'hh2', userId: 'u1', role: 'member', joinedAt: now }
		]);
	});

	afterEach(() => {
		testDb.close();
	});

	it('creates, validates, selects preferred household, renews sliding expiry, and invalidates sessions', async () => {
		const cookies = createMockCookies();

		// Anonymous returns null
		expect(await validateSession(testDb.db, cookies, false)).toBeNull();

		// Invalid token deletes cookie and returns null
		cookies.set(SESSION_COOKIE_NAME, 'bogus-token', { path: '/' });
		expect(await validateSession(testDb.db, cookies, false)).toBeNull();
		expect(cookies.get(SESSION_COOKIE_NAME)).toBeUndefined();

		// Create session
		await createSession(testDb.db, 'u1', cookies, true);
		expect(cookies.get(SESSION_COOKIE_NAME)).toBeTruthy();

		const validated = await validateSession(testDb.db, cookies, true);
		expect(validated?.user.email).toBe('sam@example.com');
		expect(validated?.households).toHaveLength(2);
		expect(validated?.activeHousehold?.id).toBe('hh1');

		// Preferred household cookie selects hh2
		setActiveHouseholdCookie(cookies, 'hh2', true);
		expect(cookies.get(HOUSEHOLD_COOKIE_NAME)).toBe('hh2');
		const withHh2 = await validateSession(testDb.db, cookies, true);
		expect(withHh2?.activeHousehold?.id).toBe('hh2');

		// Sliding renewal triggers when <15 days remain
		const soonExpiry = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 5;
		await testDb.db
			.update(sessions)
			.set({ expiresAt: soonExpiry })
			.where(eq(sessions.idHash, validated!.session.idHash));

		const renewed = await validateSession(testDb.db, cookies, true);
		expect(renewed!.session.expiresAt).toBeGreaterThan(soonExpiry);

		// Invalidate single session
		await invalidateSession(testDb.db, validated!.session.idHash, cookies);
		expect(cookies.get(SESSION_COOKIE_NAME)).toBeUndefined();
		expect(cookies.get(HOUSEHOLD_COOKIE_NAME)).toBeUndefined();
		expect(await validateSession(testDb.db, cookies, true)).toBeNull();

		// Invalidate all user sessions
		const c2 = createMockCookies();
		await createSession(testDb.db, 'u1', c2, false);
		await invalidateAllUserSessions(testDb.db, 'u1');
		expect(await validateSession(testDb.db, c2, false)).toBeNull();
	});
});
