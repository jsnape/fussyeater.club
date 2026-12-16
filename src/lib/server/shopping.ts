import { eq, and, asc, desc, inArray } from 'drizzle-orm';
import type { Database } from './db';
import {
	shoppingLists,
	shoppingListItems,
	mealPlanEntries,
	recipes,
	recipeIngredients,
	ingredients,
	eaterProfiles,
	eaterPreferences
} from './db/schema';
import {
	aggregatePlannedIngredients,
	type AisleCategory,
	type HouseholdAllergyInput,
	type HouseholdDislikeInput,
	type PlannedRecipeIngredientInput
} from '#lib/domain/shopping';

export async function getOrCreateActiveShoppingList(
	db: Database,
	householdId: string,
	defaultName = 'Weekly Shopping List'
) {
	const existing = await db
		.select()
		.from(shoppingLists)
		.where(and(eq(shoppingLists.householdId, householdId), eq(shoppingLists.status, 'active')))
		.orderBy(desc(shoppingLists.createdAt))
		.limit(1);

	if (existing[0]) return existing[0];

	const id = `sl_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
	const now = Math.floor(Date.now() / 1000);
	const row = {
		id,
		householdId,
		name: defaultName,
		startDate: null,
		endDate: null,
		status: 'active' as const,
		createdAt: now
	};
	await db.insert(shoppingLists).values(row);
	return row;
}

export async function loadHouseholdShoppingAlerts(
	db: Database,
	householdId: string
): Promise<{
	allergies: HouseholdAllergyInput[];
	dislikes: HouseholdDislikeInput[];
}> {
	const [profiles, allIngs] = await Promise.all([
		db
			.select({ id: eaterProfiles.id, name: eaterProfiles.name })
			.from(eaterProfiles)
			.where(eq(eaterProfiles.householdId, householdId)),
		db.select({ id: ingredients.id, slug: ingredients.slug }).from(ingredients)
	]);

	if (profiles.length === 0) return { allergies: [], dislikes: [] };

	const prefs = await db
		.select()
		.from(eaterPreferences)
		.where(
			inArray(
				eaterPreferences.eaterProfileId,
				profiles.map((p) => p.id)
			)
		);

	const nameById = new Map(profiles.map((p) => [p.id, p.name]));
	const slugByIngId = new Map(allIngs.map((i) => [i.id, i.slug]));

	const allergies: HouseholdAllergyInput[] = [];
	const dislikes: HouseholdDislikeInput[] = [];

	for (const p of prefs) {
		const eaterName = nameById.get(p.eaterProfileId) ?? 'Family';
		if (p.kind === 'allergy') {
			allergies.push({
				eaterName,
				allergen: p.value,
				severity: p.allergySeverity
			});
		} else if (p.kind === 'dislike') {
			dislikes.push({
				eaterName,
				value: p.value,
				ingredientId: p.ingredientId,
				ingredientSlug: p.ingredientId ? (slugByIngId.get(p.ingredientId) ?? null) : null
			});
		}
	}

	return { allergies, dislikes };
}

export async function loadHouseholdAllergies(db: Database, householdId: string) {
	const { allergies } = await loadHouseholdShoppingAlerts(db, householdId);
	return allergies;
}

export async function generateShoppingListFromEntries(
	db: Database,
	householdId: string,
	entryIds: string[],
	listName: string,
	startDate: string | null,
	endDate: string | null
) {
	const entries =
		entryIds.length > 0
			? await db
					.select()
					.from(mealPlanEntries)
					.where(
						and(
							eq(mealPlanEntries.householdId, householdId),
							inArray(mealPlanEntries.id, entryIds)
						)
					)
			: [];

	const recipeEntries = entries.filter((e): e is typeof e & { recipeId: string } =>
		Boolean(e.recipeId)
	);
	const recipeIds = Array.from(new Set(recipeEntries.map((e) => e.recipeId)));

	const inputs: PlannedRecipeIngredientInput[] = [];
	const { allergies: householdAllergies, dislikes: householdDislikes } =
		await loadHouseholdShoppingAlerts(db, householdId);

	if (recipeIds.length > 0) {
		const [recRows, recIngRows, allIngRows] = await Promise.all([
			db.select().from(recipes).where(inArray(recipes.id, recipeIds)),
			db
				.select()
				.from(recipeIngredients)
				.where(inArray(recipeIngredients.recipeId, recipeIds))
				.orderBy(asc(recipeIngredients.sortOrder)),
			db.select().from(ingredients)
		]);

		const recById = new Map(recRows.map((r) => [r.id, r]));
		const ingById = new Map(allIngRows.map((i) => [i.id, i]));

		for (const entry of recipeEntries) {
			const rec = recById.get(entry.recipeId);
			if (!rec) continue;

			const rIngs = recIngRows.filter((ri) => ri.recipeId === rec.id);
			for (const ri of rIngs) {
				const canonical = ri.ingredientId ? ingById.get(ri.ingredientId) : undefined;
				inputs.push({
					recipeId: rec.id,
					recipeTitle: rec.title,
					recipeServings: rec.servings,
					plannedServings: entry.servingsOverride ?? rec.servings,
					ingredientId: ri.ingredientId,
					canonicalSlug: canonical?.slug ?? null,
					rawName: ri.rawName,
					canonicalName: canonical?.name ?? null,
					quantity: ri.quantity,
					unit: ri.unit,
					aisleCategory: (canonical?.aisleCategory ?? 'other') as AisleCategory,
					allergens: canonical?.allergensJson ?? [],
					isOptional: ri.isOptional
				});
			}
		}
	}

	const aggregated = aggregatePlannedIngredients(inputs, householdAllergies, householdDislikes);

	// Archive previous active lists so the new generated list becomes active cleanly
	await db
		.update(shoppingLists)
		.set({ status: 'archived' })
		.where(and(eq(shoppingLists.householdId, householdId), eq(shoppingLists.status, 'active')));

	const listId = `sl_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
	const now = Math.floor(Date.now() / 1000);

	await db.insert(shoppingLists).values({
		id: listId,
		householdId,
		name: listName,
		startDate,
		endDate,
		status: 'active',
		createdAt: now
	});

	if (aggregated.length > 0) {
		// Cloudflare D1 allows at most 100 bound SQL variables per statement (11 cols -> max 8 rows/chunk)
		const rows = aggregated.map((item, idx) => ({
			id: `sli_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
			listId,
			ingredientId: item.ingredientId,
			label: item.label,
			quantity: item.quantity,
			unit: item.unit,
			aisleCategory: item.aisleCategory,
			checked: false,
			sourceRecipeIdsJson: item.sourceRecipeIds,
			allergenFlagsJson: item.allergenFlags,
			sortOrder: idx
		}));

		const CHUNK_SIZE = 8;
		for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
			await db.insert(shoppingListItems).values(rows.slice(i, i + CHUNK_SIZE));
		}
	}

	return { listId, itemCount: aggregated.length };
}

export async function addRecipeToActiveShoppingList(
	db: Database,
	householdId: string,
	recipeId: string,
	servingsOverride?: number
) {
	const recRows = await db.select().from(recipes).where(eq(recipes.id, recipeId)).limit(1);
	const rec = recRows[0];
	if (!rec) return null;

	const [activeList, recIngRows, allIngRows, alerts] = await Promise.all([
		getOrCreateActiveShoppingList(db, householdId),
		db
			.select()
			.from(recipeIngredients)
			.where(eq(recipeIngredients.recipeId, recipeId))
			.orderBy(asc(recipeIngredients.sortOrder)),
		db.select().from(ingredients),
		loadHouseholdShoppingAlerts(db, householdId)
	]);

	const ingById = new Map(allIngRows.map((i) => [i.id, i]));
	const inputs: PlannedRecipeIngredientInput[] = recIngRows.map((ri) => {
		const canonical = ri.ingredientId ? ingById.get(ri.ingredientId) : undefined;
		return {
			recipeId: rec.id,
			recipeTitle: rec.title,
			recipeServings: rec.servings,
			plannedServings: servingsOverride ?? rec.servings,
			ingredientId: ri.ingredientId,
			canonicalSlug: canonical?.slug ?? null,
			rawName: ri.rawName,
			canonicalName: canonical?.name ?? null,
			quantity: ri.quantity,
			unit: ri.unit,
			aisleCategory: (canonical?.aisleCategory ?? 'other') as AisleCategory,
			allergens: canonical?.allergensJson ?? [],
			isOptional: ri.isOptional
		};
	});

	const aggregated = aggregatePlannedIngredients(inputs, alerts.allergies, alerts.dislikes);
	const existingItems = await db
		.select()
		.from(shoppingListItems)
		.where(eq(shoppingListItems.listId, activeList.id));

	let addedCount = 0;
	for (const item of aggregated) {
		const match = existingItems.find(
			(ex) =>
				!ex.checked &&
				((item.ingredientId && ex.ingredientId === item.ingredientId) ||
					ex.label.toLowerCase() === item.label.toLowerCase()) &&
				ex.unit.toLowerCase() === item.unit.toLowerCase()
		);

		if (match) {
			const nextQty =
				match.quantity !== null && item.quantity !== null
					? Number((match.quantity + item.quantity).toFixed(2))
					: (match.quantity ?? item.quantity);
			const nextSources = Array.from(
				new Set([...(match.sourceRecipeIdsJson ?? []), ...item.sourceRecipeIds])
			);
			await db
				.update(shoppingListItems)
				.set({
					quantity: nextQty,
					sourceRecipeIdsJson: nextSources
				})
				.where(eq(shoppingListItems.id, match.id));
		} else {
			await db.insert(shoppingListItems).values({
				id: `sli_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
				listId: activeList.id,
				ingredientId: item.ingredientId,
				label: item.label,
				quantity: item.quantity,
				unit: item.unit,
				aisleCategory: item.aisleCategory,
				checked: false,
				sourceRecipeIdsJson: item.sourceRecipeIds,
				allergenFlagsJson: item.allergenFlags,
				sortOrder: existingItems.length + addedCount
			});
			addedCount += 1;
		}
	}

	return { listId: activeList.id, itemCount: aggregated.length };
}
