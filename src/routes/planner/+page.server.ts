import type { PageServerLoad } from './$types';
import { eq, and, gte, lte, asc } from 'drizzle-orm';
import { mealPlanEntries, ingredients } from '#lib/server/db/schema';
import { listVisibleRecipes, loadHouseholdEaters } from '#lib/server/recipes';

function formatIsoDate(date: Date): string {
	const y = date.getUTCFullYear();
	const m = String(date.getUTCMonth() + 1).padStart(2, '0');
	const d = String(date.getUTCDate()).padStart(2, '0');
	return `${y}-${m}-${d}`;
}

function getMonday(rawWeekParam: string | null): Date {
	let base: Date;
	if (rawWeekParam && /^\d{4}-\d{2}-\d{2}$/.test(rawWeekParam)) {
		const [y, m, d] = rawWeekParam.split('-').map(Number);
		base = new Date(Date.UTC(y, m - 1, d));
	} else {
		const now = new Date();
		base = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
	}
	const day = base.getUTCDay(); // 0=Sun..6=Sat
	const diffToMonday = day === 0 ? -6 : 1 - day;
	base.setUTCDate(base.getUTCDate() + diffToMonday);
	return base;
}

export const load: PageServerLoad = async ({ locals, url }) => {
	const monday = getMonday(url.searchParams.get('week'));
	const weekDays = Array.from({ length: 7 }, (_, i) => {
		const d = new Date(monday);
		d.setUTCDate(monday.getUTCDate() + i);
		return {
			iso: formatIsoDate(d),
			weekday: d.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' }),
			dayNum: d.getUTCDate(),
			monthShort: d.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })
		};
	});

	const prevDate = new Date(monday);
	prevDate.setUTCDate(monday.getUTCDate() - 7);
	const nextDate = new Date(monday);
	nextDate.setUTCDate(monday.getUTCDate() + 7);

	const startIso = weekDays[0].iso;
	const endIso = weekDays[6].iso;
	const todayIso = formatIsoDate(new Date());

	if (!locals.user || !locals.activeHousehold || !locals.db) {
		return {
			authenticated: false,
			weekDays,
			startIso,
			endIso,
			todayIso,
			prevWeek: formatIsoDate(prevDate),
			nextWeek: formatIsoDate(nextDate),
			entries: [],
			recipes: [],
			eaters: [],
			canonicalIngredients: []
		};
	}

	const [entries, visibleRecipes, eaters, canonicalIngredients] = await Promise.all([
		locals.db
			.select()
			.from(mealPlanEntries)
			.where(
				and(
					eq(mealPlanEntries.householdId, locals.activeHousehold.id),
					gte(mealPlanEntries.planDate, startIso),
					lte(mealPlanEntries.planDate, endIso)
				)
			)
			.orderBy(asc(mealPlanEntries.createdAt)),
		listVisibleRecipes(locals.db, locals.activeHousehold.id),
		loadHouseholdEaters(locals.db, locals.activeHousehold.id),
		locals.db
			.select({
				id: ingredients.id,
				name: ingredients.name,
				slug: ingredients.slug,
				foodGroup: ingredients.foodGroup,
				plantColour: ingredients.plantColour,
				aliasesJson: ingredients.aliasesJson
			})
			.from(ingredients)
	]);

	return {
		authenticated: true,
		weekDays,
		startIso,
		endIso,
		todayIso,
		prevWeek: formatIsoDate(prevDate),
		nextWeek: formatIsoDate(nextDate),
		entries,
		recipes: visibleRecipes,
		eaters,
		canonicalIngredients
	};
};
