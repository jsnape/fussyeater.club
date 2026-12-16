import { fail, redirect } from '@sveltejs/kit';
import { eq, and, asc, inArray } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { shoppingListItems, shoppingLists, recipes } from '#lib/server/db/schema';
import {
	getOrCreateActiveShoppingList,
	generateShoppingListFromEntries
} from '#lib/server/shopping';
import { requireHousehold } from '#lib/server/auth/guards';
import type { AisleCategory } from '#lib/domain/shopping';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user || !locals.activeHousehold || !locals.db) {
		return {
			authenticated: false,
			list: null,
			items: [],
			recipeTitleById: {} as Record<string, string>
		};
	}

	const activeList = await getOrCreateActiveShoppingList(locals.db, locals.activeHousehold.id);
	const items = await locals.db
		.select()
		.from(shoppingListItems)
		.where(eq(shoppingListItems.listId, activeList.id))
		.orderBy(asc(shoppingListItems.sortOrder), asc(shoppingListItems.label));

	const allSourceIds = Array.from(
		new Set(items.flatMap((i) => i.sourceRecipeIdsJson ?? []))
	);

	const recipeTitleById: Record<string, string> = {};
	if (allSourceIds.length > 0) {
		const recRows = await locals.db
			.select({ id: recipes.id, title: recipes.title })
			.from(recipes)
			.where(inArray(recipes.id, allSourceIds));
		for (const r of recRows) {
			recipeTitleById[r.id] = r.title;
		}
	}

	return {
		authenticated: true,
		list: activeList,
		items,
		recipeTitleById
	};
};

export const actions: Actions = {
	generateFromPlan: async ({ request, locals, url }) => {
		const { household } = requireHousehold(locals, url.pathname);
		if (!locals.db) return fail(503, { error: 'Database unavailable.' });

		const formData = await request.formData();
		const entryIds = formData.getAll('entryIds').map(String).filter(Boolean);
		const listName = String(formData.get('listName') ?? 'Weekly Shopping List').trim();
		const startDate = String(formData.get('startDate') ?? '') || null;
		const endDate = String(formData.get('endDate') ?? '') || null;

		await generateShoppingListFromEntries(
			locals.db,
			household.id,
			entryIds,
			listName || 'Weekly Shopping List',
			startDate,
			endDate
		);

		throw redirect(303, '/shopping');
	},

	addManualItem: async ({ request, locals, url }) => {
		const { household } = requireHousehold(locals, url.pathname);
		if (!locals.db) return fail(503, { error: 'Database unavailable.' });

		const formData = await request.formData();
		const label = String(formData.get('label') ?? '').trim();
		const rawQty = String(formData.get('quantity') ?? '').trim();
		const unit = String(formData.get('unit') ?? '').trim();
		const aisleCategory = String(formData.get('aisleCategory') ?? 'other') as AisleCategory;

		if (!label) {
			return fail(400, { error: 'Please enter an item name.' });
		}

		const quantity = rawQty === '' ? null : Number(rawQty);
		const activeList = await getOrCreateActiveShoppingList(locals.db, household.id);

		await locals.db.insert(shoppingListItems).values({
			id: `sli_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
			listId: activeList.id,
			ingredientId: null,
			label,
			quantity: quantity !== null && Number.isFinite(quantity) ? quantity : null,
			unit,
			aisleCategory,
			checked: false,
			sourceRecipeIdsJson: [],
			allergenFlagsJson: [],
			sortOrder: 999
		});

		return { added: true };
	},

	clearChecked: async ({ locals, url }) => {
		const { household } = requireHousehold(locals, url.pathname);
		if (!locals.db) return fail(503, { error: 'Database unavailable.' });

		const activeList = await getOrCreateActiveShoppingList(locals.db, household.id);
		await locals.db
			.delete(shoppingListItems)
			.where(
				and(eq(shoppingListItems.listId, activeList.id), eq(shoppingListItems.checked, true))
			);

		return { cleared: true };
	},

	startFreshList: async ({ locals, url }) => {
		const { household } = requireHousehold(locals, url.pathname);
		if (!locals.db) return fail(503, { error: 'Database unavailable.' });

		await locals.db
			.update(shoppingLists)
			.set({ status: 'archived' })
			.where(and(eq(shoppingLists.householdId, household.id), eq(shoppingLists.status, 'active')));

		await getOrCreateActiveShoppingList(locals.db, household.id, 'Shopping List');
		return { reset: true };
	}
};
