import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createTestD1 } from './db/test-d1';
import { copyPreviousWeekPlan, shiftIsoDate } from './planner';
import { users, households, mealPlanEntries } from './db/schema';
import { eq } from 'drizzle-orm';

describe('planner utilities and Repeat Last Week (D1 integration)', () => {
	let testDb: ReturnType<typeof createTestD1>;

	beforeEach(async () => {
		testDb = createTestD1();
		const now = Math.floor(Date.now() / 1000);
		await testDb.db.insert(users).values({
			id: 'u1',
			email: 'sam@example.com',
			name: 'Sam',
			passwordHash: 'hash',
			role: 'user',
			createdAt: now
		});
		await testDb.db.insert(households).values({
			id: 'hh1',
			name: 'Kitchen',
			slug: 'kitchen',
			createdBy: 'u1',
			createdAt: now
		});
	});

	afterEach(() => {
		testDb.close();
	});

	it('shifts ISO dates accurately across month/year boundaries', () => {
		expect(shiftIsoDate('2026-12-28', 7)).toBe('2027-01-04');
		expect(shiftIsoDate('2026-03-02', -7)).toBe('2026-02-23');
	});

	it('copies previous week meals with attendance and guest covers idempotently', async () => {
		const now = Math.floor(Date.now() / 1000);
		// Empty previous week returns 0
		expect(await copyPreviousWeekPlan(testDb.db, 'hh1', '2026-12-14')).toEqual({ copied: 0 });

		await testDb.db.insert(mealPlanEntries).values([
			{
				id: 'mp-prev-1',
				householdId: 'hh1',
				planDate: '2026-12-08',
				mealSlot: 'dinner',
				recipeId: null,
				customTitle: 'Leftovers',
				servingsOverride: 3,
				absentMemberIdsJson: ['eater-leo'],
				guestCovers: 1,
				notes: 'Grandma visiting',
				createdAt: now
			},
			{
				id: 'mp-prev-2',
				householdId: 'hh1',
				planDate: '2026-12-10',
				mealSlot: 'lunch',
				recipeId: null,
				customTitle: 'Soup & bread',
				servingsOverride: 2,
				absentMemberIdsJson: [],
				guestCovers: 0,
				notes: '',
				createdAt: now
			}
		]);

		const firstCopy = await copyPreviousWeekPlan(testDb.db, 'hh1', '2026-12-14');
		expect(firstCopy.copied).toBe(2);

		// Second call should skip already-copied duplicates
		const secondCopy = await copyPreviousWeekPlan(testDb.db, 'hh1', '2026-12-14');
		expect(secondCopy.copied).toBe(0);

		const all = await testDb.db
			.select()
			.from(mealPlanEntries)
			.where(eq(mealPlanEntries.householdId, 'hh1'));

		const copiedDinner = all.find((e) => e.planDate === '2026-12-15');
		expect(copiedDinner?.customTitle).toBe('Leftovers');
		expect(copiedDinner?.absentMemberIdsJson).toEqual(['eater-leo']);
		expect(copiedDinner?.guestCovers).toBe(1);
		expect(copiedDinner?.notes).toBe('Grandma visiting');
	});
});
