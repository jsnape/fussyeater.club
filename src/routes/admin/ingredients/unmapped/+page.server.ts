import { fail } from '@sveltejs/kit';
import { asc } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { ingredients } from '#lib/server/db/schema';
import { requireAuth } from '#lib/server/auth/guards';
import {
	addAliasToIngredient,
	createCanonicalIngredient,
	getUnmappedIngredients
} from '#lib/server/ingredients';
import type { FoodGroup, PlantColour } from '#lib/domain/allergens';

export const load: PageServerLoad = async ({ locals, url }) => {
	const user = requireAuth(locals, url.pathname);
	if (user.role !== 'admin') {
		return { authorized: false, unmapped: [], canonicals: [] };
	}
	if (!locals.db) {
		return { authorized: true, unmapped: [], canonicals: [] };
	}

	const [unmapped, canonicals] = await Promise.all([
		getUnmappedIngredients(locals.db),
		locals.db
			.select({ id: ingredients.id, name: ingredients.name, foodGroup: ingredients.foodGroup })
			.from(ingredients)
			.orderBy(asc(ingredients.name))
	]);

	return {
		authorized: true,
		unmapped,
		canonicals
	};
};

export const actions: Actions = {
	bulkResolve: async ({ request, locals, url }) => {
		const user = requireAuth(locals, url.pathname);
		if (user.role !== 'admin') return fail(403, { error: 'Admin access required.' });
		if (!locals.db) return fail(503, { error: 'Database unavailable.' });

		const formData = await request.formData();
		const rawPayload = String(formData.get('operationsJson') ?? '[]');
		let ops: Array<
			| { mode: 'alias'; name: string; targetId: string }
			| { mode: 'create'; name: string; foodGroup: FoodGroup; plantColour: PlantColour | null }
		>;

		try {
			ops = JSON.parse(rawPayload);
		} catch {
			return fail(400, { error: 'Invalid bulk resolution payload.' });
		}

		let createdCount = 0;
		let aliasedCount = 0;
		const failed: string[] = [];

		for (const op of ops) {
			if (op.mode === 'alias') {
				const res = await addAliasToIngredient(locals.db, op.targetId, op.name);
				if (res.ok) aliasedCount += 1;
				else failed.push(`${op.name} (${res.error})`);
			} else if (op.mode === 'create') {
				const res = await createCanonicalIngredient(locals.db, {
					name: op.name,
					foodGroup: op.foodGroup,
					plantColour: op.plantColour
				});
				if (res.ok) createdCount += 1;
				else failed.push(`${op.name} (${res.error})`);
			}
		}

		return {
			summary: `Added ${createdCount} canonical ingredient${createdCount === 1 ? '' : 's'} and mapped ${aliasedCount} alias${aliasedCount === 1 ? '' : 'es'}.`,
			failed
		};
	}
};
