import { eq, and, gte, lte, asc } from 'drizzle-orm';
import type { Database } from './db';
import { mealPlanEntries } from './db/schema';

export function shiftIsoDate(isoDate: string, deltaDays: number): string {
	const [y, m, d] = isoDate.split('-').map(Number);
	const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
	const yy = dt.getUTCFullYear();
	const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
	const dd = String(dt.getUTCDate()).padStart(2, '0');
	return `${yy}-${mm}-${dd}`;
}

export async function copyPreviousWeekPlan(
	db: Database,
	householdId: string,
	targetMondayIso: string
): Promise<{ copied: number }> {
	const prevStart = shiftIsoDate(targetMondayIso, -7);
	const prevEnd = shiftIsoDate(targetMondayIso, -1);
	const targetEnd = shiftIsoDate(targetMondayIso, 6);

	const [prevEntries, existingTargetEntries] = await Promise.all([
		db
			.select()
			.from(mealPlanEntries)
			.where(
				and(
					eq(mealPlanEntries.householdId, householdId),
					gte(mealPlanEntries.planDate, prevStart),
					lte(mealPlanEntries.planDate, prevEnd)
				)
			)
			.orderBy(asc(mealPlanEntries.createdAt)),
		db
			.select()
			.from(mealPlanEntries)
			.where(
				and(
					eq(mealPlanEntries.householdId, householdId),
					gte(mealPlanEntries.planDate, targetMondayIso),
					lte(mealPlanEntries.planDate, targetEnd)
				)
			)
	]);

	if (prevEntries.length === 0) {
		return { copied: 0 };
	}

	const existingSignature = new Set(
		existingTargetEntries.map(
			(e) => `${e.planDate}::${e.mealSlot}::${e.recipeId ?? ''}::${e.customTitle ?? ''}`
		)
	);

	const now = Math.floor(Date.now() / 1000);
	const toInsert = [];

	for (const entry of prevEntries) {
		const newDate = shiftIsoDate(entry.planDate, 7);
		const sig = `${newDate}::${entry.mealSlot}::${entry.recipeId ?? ''}::${entry.customTitle ?? ''}`;
		if (existingSignature.has(sig)) continue;
		existingSignature.add(sig);

		toInsert.push({
			id: `mp_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
			householdId,
			planDate: newDate,
			mealSlot: entry.mealSlot,
			recipeId: entry.recipeId,
			customTitle: entry.customTitle,
			servingsOverride: entry.servingsOverride,
			absentMemberIdsJson: entry.absentMemberIdsJson ?? [],
			guestCovers: entry.guestCovers ?? 0,
			notes: entry.notes,
			createdAt: now
		});
	}

	// Chunk inserts safely below D1's 100 SQL bound parameter limit (11 cols -> max 8 rows)
	for (let i = 0; i < toInsert.length; i += 8) {
		await db.insert(mealPlanEntries).values(toInsert.slice(i, i + 8));
	}

	return { copied: toInsert.length };
}
