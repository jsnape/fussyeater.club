import { json, error } from '@sveltejs/kit';
import { eq, and } from 'drizzle-orm';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { shoppingListItems, shoppingLists } from '#lib/server/db/schema';

const patchItemSchema = z.object({
	checked: z.boolean()
});

export const PATCH: RequestHandler = async ({ params, request, locals }) => {
	if (!locals.user || !locals.activeHousehold) {
		throw error(401, 'Please sign in.');
	}
	if (!locals.db) throw error(503, 'Database unavailable.');

	const body = await request.json().catch(() => null);
	const parsed = patchItemSchema.safeParse(body);
	if (!parsed.success) {
		throw error(400, 'Invalid item state.');
	}

	const rows = await locals.db
		.select({
			id: shoppingListItems.id,
			householdId: shoppingLists.householdId
		})
		.from(shoppingListItems)
		.innerJoin(shoppingLists, eq(shoppingListItems.listId, shoppingLists.id))
		.where(eq(shoppingListItems.id, params.id))
		.limit(1);

	if (!rows[0] || rows[0].householdId !== locals.activeHousehold.id) {
		throw error(404, 'Shopping list item not found.');
	}

	await locals.db
		.update(shoppingListItems)
		.set({ checked: parsed.data.checked })
		.where(eq(shoppingListItems.id, params.id));

	return json({ ok: true, checked: parsed.data.checked });
};

export const DELETE: RequestHandler = async ({ params, locals }) => {
	if (!locals.user || !locals.activeHousehold) {
		throw error(401, 'Please sign in.');
	}
	if (!locals.db) throw error(503, 'Database unavailable.');

	const rows = await locals.db
		.select({
			id: shoppingListItems.id,
			householdId: shoppingLists.householdId
		})
		.from(shoppingListItems)
		.innerJoin(shoppingLists, eq(shoppingListItems.listId, shoppingLists.id))
		.where(and(eq(shoppingListItems.id, params.id), eq(shoppingLists.householdId, locals.activeHousehold.id)))
		.limit(1);

	if (!rows[0]) {
		throw error(404, 'Shopping list item not found.');
	}

	await locals.db.delete(shoppingListItems).where(eq(shoppingListItems.id, params.id));
	return json({ ok: true });
};
