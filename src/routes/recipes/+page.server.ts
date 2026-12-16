import type { PageServerLoad } from './$types';
import { asc } from 'drizzle-orm';
import { tags } from '#lib/server/db/schema';
import { listVisibleRecipes, loadHouseholdEaters } from '#lib/server/recipes';

export const load: PageServerLoad = async ({ locals, url }) => {
	const db = locals.db;
	const activeHouseholdId = locals.activeHousehold?.id ?? null;

	if (!db) {
		return {
			recipes: [],
			eaters: [],
			allTags: [],
			initialTag: url.searchParams.get('tag') ?? ''
		};
	}

	const [visibleRecipes, eaters, allTags] = await Promise.all([
		listVisibleRecipes(db, activeHouseholdId),
		loadHouseholdEaters(db, activeHouseholdId),
		db.select().from(tags).orderBy(asc(tags.label))
	]);

	return {
		recipes: visibleRecipes,
		eaters,
		allTags,
		initialTag: url.searchParams.get('tag') ?? ''
	};
};
