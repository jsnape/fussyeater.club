import type { PageServerLoad } from './$types';
import { eq, asc } from 'drizzle-orm';
import { loadShowcaseData } from '#lib/server/db/showcase';
import { eaterProfiles, eaterPreferences, ingredients } from '#lib/server/db/schema';
import type { EaterProfileInput } from '#lib/domain/compatibility';

export const load: PageServerLoad = async ({ locals }) => {
	const showcase = await loadShowcaseData(locals.db);

	let householdEaters: EaterProfileInput[] = showcase.eaters;

	// If signed in with an active household, score recipes against THEIR real eater profiles
	if (locals.db && locals.activeHousehold) {
		const [profiles, prefs, allIngs] = await Promise.all([
			locals.db
				.select()
				.from(eaterProfiles)
				.where(eq(eaterProfiles.householdId, locals.activeHousehold.id))
				.orderBy(asc(eaterProfiles.sortOrder), asc(eaterProfiles.createdAt)),
			locals.db.select().from(eaterPreferences),
			locals.db.select().from(ingredients)
		]);

		const ingById = new Map(allIngs.map((i) => [i.id, i]));
		householdEaters = profiles.map((p) => ({
			id: p.id,
			name: p.name,
			avatarEmoji: p.avatarEmoji,
			avatarColor: p.avatarColor,
			preferences: prefs
				.filter((pref) => pref.eaterProfileId === p.id)
				.map((pref) => ({
					kind: pref.kind,
					value: pref.value,
					ingredientSlug: pref.ingredientId ? (ingById.get(pref.ingredientId)?.slug ?? null) : null,
					severity: pref.severity,
					allergySeverity: pref.allergySeverity,
					note: pref.note
				}))
		}));
	}

	return {
		source: showcase.source,
		recipes: showcase.recipes.slice(0, 3),
		featured:
			showcase.recipes.find((r) => r.slug === 'velvet-hidden-veg-bolognese') ??
			showcase.recipes[0] ??
			null,
		eaters: householdEaters
	};
};
