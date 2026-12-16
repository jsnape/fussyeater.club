import type { Cookies } from '@sveltejs/kit';
import { eq, and, gt } from 'drizzle-orm';
import type { Database } from '#lib/server/db';
import { sessions, users, householdMembers, households } from '#lib/server/db/schema';
import { generateRandomToken, sha256Hex } from './password';

export const SESSION_COOKIE_NAME = 'fe_session';
export const HOUSEHOLD_COOKIE_NAME = 'fe_household';

const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 30; // 30 days
const RENEW_THRESHOLD_SECONDS = 60 * 60 * 24 * 15; // renew when <15 days left

export interface SessionHousehold {
	id: string;
	name: string;
	slug: string;
	role: 'owner' | 'member';
}

export interface ValidatedSession {
	user: {
		id: string;
		email: string;
		name: string;
		role: 'user' | 'admin';
	};
	session: {
		idHash: string;
		userId: string;
		expiresAt: number;
	};
	households: SessionHousehold[];
	activeHousehold: SessionHousehold | null;
}

export async function createSession(
	db: Database,
	userId: string,
	cookies: Cookies,
	isSecure: boolean
): Promise<string> {
	const token = generateRandomToken(32);
	const idHash = await sha256Hex(token);
	const now = Math.floor(Date.now() / 1000);
	const expiresAt = now + SESSION_DURATION_SECONDS;

	await db.insert(sessions).values({
		idHash,
		userId,
		expiresAt,
		createdAt: now
	});

	cookies.set(SESSION_COOKIE_NAME, token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: isSecure,
		maxAge: SESSION_DURATION_SECONDS
	});

	return token;
}

export function setActiveHouseholdCookie(
	cookies: Cookies,
	householdId: string,
	isSecure: boolean
): void {
	cookies.set(HOUSEHOLD_COOKIE_NAME, householdId, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: isSecure,
		maxAge: SESSION_DURATION_SECONDS
	});
}

export async function validateSession(
	db: Database,
	cookies: Cookies,
	isSecure: boolean
): Promise<ValidatedSession | null> {
	const token = cookies.get(SESSION_COOKIE_NAME);
	if (!token) return null;

	const idHash = await sha256Hex(token);
	const now = Math.floor(Date.now() / 1000);

	const rows = await db
		.select({
			sessionIdHash: sessions.idHash,
			sessionUserId: sessions.userId,
			sessionExpiresAt: sessions.expiresAt,
			userId: users.id,
			userEmail: users.email,
			userName: users.name,
			userRole: users.role
		})
		.from(sessions)
		.innerJoin(users, eq(sessions.userId, users.id))
		.where(and(eq(sessions.idHash, idHash), gt(sessions.expiresAt, now)))
		.limit(1);

	const row = rows[0];
	if (!row) {
		cookies.delete(SESSION_COOKIE_NAME, { path: '/' });
		return null;
	}

	// Sliding expiration renewal
	let expiresAt = row.sessionExpiresAt;
	if (expiresAt - now < RENEW_THRESHOLD_SECONDS) {
		expiresAt = now + SESSION_DURATION_SECONDS;
		await db.update(sessions).set({ expiresAt }).where(eq(sessions.idHash, idHash));
		cookies.set(SESSION_COOKIE_NAME, token, {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			secure: isSecure,
			maxAge: SESSION_DURATION_SECONDS
		});
	}

	const memberRows = await db
		.select({
			id: households.id,
			name: households.name,
			slug: households.slug,
			role: householdMembers.role
		})
		.from(householdMembers)
		.innerJoin(households, eq(householdMembers.householdId, households.id))
		.where(eq(householdMembers.userId, row.userId));

	const preferredId = cookies.get(HOUSEHOLD_COOKIE_NAME);
	const activeHousehold =
		memberRows.find((h) => h.id === preferredId) ?? memberRows[0] ?? null;

	return {
		user: {
			id: row.userId,
			email: row.userEmail,
			name: row.userName,
			role: row.userRole
		},
		session: {
			idHash: row.sessionIdHash,
			userId: row.sessionUserId,
			expiresAt
		},
		households: memberRows,
		activeHousehold
	};
}

export async function invalidateSession(
	db: Database,
	idHash: string,
	cookies: Cookies
): Promise<void> {
	await db.delete(sessions).where(eq(sessions.idHash, idHash));
	cookies.delete(SESSION_COOKIE_NAME, { path: '/' });
	cookies.delete(HOUSEHOLD_COOKIE_NAME, { path: '/' });
}

export async function invalidateAllUserSessions(db: Database, userId: string): Promise<void> {
	await db.delete(sessions).where(eq(sessions.userId, userId));
}
