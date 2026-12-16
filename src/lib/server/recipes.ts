import { eq, or, and, asc, desc, inArray } from 'drizzle-orm';
import type { Database } from './db';
import {
	recipes,
	recipeIngredients,
	recipeSteps,
	recipeTags,
	tags,
	ingredients,
	eaterProfiles,
	eaterPreferences,
	householdRecipeNotes,
	type RecipeSourceReference
} from './db/schema';
export type { RecipeSourceReference };
import type { EaterProfileInput } from '#lib/domain/compatibility';
import { normalizeAllergen } from '#lib/domain/allergens';
import { findCanonicalIngredient } from '#lib/domain/plural-variants';
import { slugify } from './households';

export type RecipePlaceholderTheme = 'pasta' | 'bowl' | 'bake' | 'crunch' | 'soup' | 'sweet';
export type ServingTemp = 'warm' | 'cold' | 'room-temp';
export type EaterVerdict = 'loved' | 'ok' | 'tweak' | 'nope';

export interface HydratedRecipe {
	id: string;
	slug: string;
	householdId: string | null;
	authorId: string | null;
	visibility: 'household' | 'public';
	sourceType: 'internal' | 'external';
	sourceUrl: string | null;
	sourceReference: RecipeSourceReference | null;
	title: string;
	summary: string;
	prepMins: number;
	cookMins: number;
	servings: number;
	yieldText: string;
	imageKey: string | null;
	imageUrl: string | null;
	placeholderTheme: RecipePlaceholderTheme;
	textures: string[];
	servingTemp: ServingTemp;
	isSeparatedFriendly: boolean;
	allergens: string[];
	createdAt: number;
	updatedAt: number;
	tags: Array<{ id: string; slug: string; label: string; category: string }>;
	ingredients: Array<{
		id: string;
		ingredientId: string | null;
		canonicalSlug: string | null;
		rawName: string;
		quantity: number | null;
		unit: string;
		prepNote: string;
		groupName: string;
		isOptional: boolean;
		aisleCategory: string;
		allergens: string[];
		sortOrder: number;
	}>;
	steps: Array<{
		id: string;
		stepNumber: number;
		instruction: string;
		fussyEaterTip: string | null;
	}>;
	householdNote: {
		isFavorite: boolean;
		eaterVerdicts: Record<string, EaterVerdict>;
		notes: string;
	} | null;
}

export async function loadHouseholdEaters(
	db: Database,
	householdId: string | null
): Promise<EaterProfileInput[]> {
	if (!householdId) return [];

	const [profiles, allIngs] = await Promise.all([
		db
			.select()
			.from(eaterProfiles)
			.where(eq(eaterProfiles.householdId, householdId))
			.orderBy(asc(eaterProfiles.sortOrder), asc(eaterProfiles.createdAt)),
		db.select().from(ingredients)
	]);

	if (profiles.length === 0) return [];

	const profileIds = profiles.map((p) => p.id);
	const prefs = await db
		.select()
		.from(eaterPreferences)
		.where(inArray(eaterPreferences.eaterProfileId, profileIds));

	const ingById = new Map(allIngs.map((i) => [i.id, i]));

	return profiles.map((p) => ({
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

async function hydrateRecipeRows(
	db: Database,
	recipeRows: Array<typeof recipes.$inferSelect>,
	activeHouseholdId: string | null
): Promise<HydratedRecipe[]> {
	if (recipeRows.length === 0) return [];

	const recipeIds = recipeRows.map((r) => r.id);

	const [allIngs, recIngs, recSteps, allTags, recTags, hhNotes] = await Promise.all([
		db.select().from(ingredients),
		db
			.select()
			.from(recipeIngredients)
			.where(inArray(recipeIngredients.recipeId, recipeIds))
			.orderBy(asc(recipeIngredients.sortOrder)),
		db
			.select()
			.from(recipeSteps)
			.where(inArray(recipeSteps.recipeId, recipeIds))
			.orderBy(asc(recipeSteps.stepNumber)),
		db.select().from(tags),
		db.select().from(recipeTags).where(inArray(recipeTags.recipeId, recipeIds)),
		activeHouseholdId
			? db
					.select()
					.from(householdRecipeNotes)
					.where(
						and(
							eq(householdRecipeNotes.householdId, activeHouseholdId),
							inArray(householdRecipeNotes.recipeId, recipeIds)
						)
					)
			: Promise.resolve([])
	]);

	const ingById = new Map(allIngs.map((i) => [i.id, i]));
	const tagById = new Map(allTags.map((t) => [t.id, t]));
	const noteByRecipeId = new Map(hhNotes.map((n) => [n.recipeId, n]));

	return recipeRows.map((r) => {
		const rIngs = recIngs
			.filter((ri) => ri.recipeId === r.id)
			.map((ri) => {
				const canonical = ri.ingredientId ? ingById.get(ri.ingredientId) : undefined;
				return {
					id: ri.id,
					ingredientId: ri.ingredientId,
					canonicalSlug: canonical?.slug ?? null,
					rawName: ri.rawName,
					quantity: ri.quantity,
					unit: ri.unit,
					prepNote: ri.prepNote,
					groupName: ri.groupName,
					isOptional: ri.isOptional,
					aisleCategory: canonical?.aisleCategory ?? 'other',
					allergens: canonical?.allergensJson ?? [],
					sortOrder: ri.sortOrder
				};
			});

		const mergedAllergens = new Set<string>((r.allergensJson ?? []).map(normalizeAllergen));
		for (const ing of rIngs) {
			for (const a of ing.allergens) mergedAllergens.add(normalizeAllergen(a));
		}

		const rSteps = recSteps
			.filter((s) => s.recipeId === r.id)
			.map((s) => ({
				id: s.id,
				stepNumber: s.stepNumber,
				instruction: s.instruction,
				fussyEaterTip: s.fussyEaterTip
			}));

		const rTags = recTags
			.filter((rt) => rt.recipeId === r.id)
			.map((rt) => tagById.get(rt.tagId))
			.filter((t): t is NonNullable<typeof t> => Boolean(t));

		const note = noteByRecipeId.get(r.id);

		return {
			id: r.id,
			slug: r.slug,
			householdId: r.householdId,
			authorId: r.authorId,
			visibility: r.visibility,
			sourceType: r.sourceType,
			sourceUrl: r.sourceUrl,
			sourceReference: r.sourceReferenceJson ?? null,
			title: r.title,
			summary: r.summary,
			prepMins: r.prepMins,
			cookMins: r.cookMins,
			servings: r.servings,
			yieldText: r.yieldText ?? '',
			imageKey: r.imageKey,
			imageUrl: r.imageKey ? `/media/${r.imageKey}` : null,
			placeholderTheme: r.placeholderTheme,
			textures: r.texturesJson ?? [],
			servingTemp: r.servingTemp,
			isSeparatedFriendly: r.isSeparatedFriendly,
			allergens: Array.from(mergedAllergens),
			createdAt: r.createdAt,
			updatedAt: r.updatedAt,
			tags: rTags,
			ingredients: rIngs,
			steps: rSteps,
			householdNote: note
				? {
						isFavorite: note.isFavorite,
						eaterVerdicts: note.eaterVerdictsJson ?? {},
						notes: note.notes
					}
				: null
		};
	});
}

export async function listVisibleRecipes(
	db: Database,
	activeHouseholdId: string | null
): Promise<HydratedRecipe[]> {
	const condition = activeHouseholdId
		? or(eq(recipes.visibility, 'public'), eq(recipes.householdId, activeHouseholdId))
		: eq(recipes.visibility, 'public');

	const rows = await db
		.select()
		.from(recipes)
		.where(condition)
		.orderBy(desc(recipes.createdAt));

	return hydrateRecipeRows(db, rows, activeHouseholdId);
}

export async function getVisibleRecipeBySlug(
	db: Database,
	slug: string,
	activeHouseholdId: string | null
): Promise<HydratedRecipe | null> {
	const rows = await db.select().from(recipes).where(eq(recipes.slug, slug)).limit(1);
	const row = rows[0];
	if (!row) return null;

	if (row.visibility === 'household' && row.householdId !== activeHouseholdId) {
		return null;
	}

	const hydrated = await hydrateRecipeRows(db, [row], activeHouseholdId);
	return hydrated[0] ?? null;
}

export interface UpsertRecipeInput {
	title: string;
	summary: string;
	visibility: 'household' | 'public';
	sourceType: 'internal' | 'external';
	sourceUrl: string | null;
	sourceReference?: RecipeSourceReference | null;
	prepMins: number;
	cookMins: number;
	servings: number;
	yieldText?: string;
	imageKey: string | null;
	placeholderTheme: RecipePlaceholderTheme;
	textures: string[];
	servingTemp: ServingTemp;
	isSeparatedFriendly: boolean;
	allergens: string[];
	tagSlugs: string[];
	ingredients: Array<{
		rawName: string;
		quantity: number | null;
		unit: string;
		prepNote: string;
		groupName?: string;
		isOptional: boolean;
	}>;
	steps: Array<{
		instruction: string;
		fussyEaterTip: string | null;
	}>;
}

async function generateUniqueRecipeSlug(db: Database, title: string, excludeId?: string): Promise<string> {
	const base = slugify(title) || 'recipe';
	const existing = await db
		.select({ id: recipes.id, slug: recipes.slug })
		.from(recipes)
		.where(eq(recipes.slug, base))
		.limit(1);

	if (existing.length === 0 || existing[0].id === excludeId) {
		return base;
	}

	return `${base}-${crypto.randomUUID().slice(0, 6)}`;
}

export async function createRecipe(
	db: Database,
	householdId: string,
	authorId: string,
	input: UpsertRecipeInput
): Promise<{ id: string; slug: string }> {
	const id = `rec_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
	const slug = await generateUniqueRecipeSlug(db, input.title);
	const now = Math.floor(Date.now() / 1000);

	const [allIngs, allTags] = await Promise.all([
		db.select().from(ingredients),
		db.select().from(tags)
	]);

	const matchedIngs = input.ingredients.map((item) => {
		const canonical = findCanonicalIngredient(item.rawName, allIngs);
		return { item, canonical };
	});

	const derivedAllergens = new Set<string>(input.allergens.map(normalizeAllergen));
	for (const { canonical } of matchedIngs) {
		for (const a of canonical?.allergensJson ?? []) {
			derivedAllergens.add(normalizeAllergen(a));
		}
	}

	await db.insert(recipes).values({
		id,
		slug,
		householdId,
		authorId,
		visibility: input.visibility,
		sourceType: input.sourceType,
		sourceUrl: input.sourceType === 'external' ? input.sourceUrl : null,
		sourceReferenceJson: input.sourceType === 'external' ? (input.sourceReference ?? null) : null,
		title: input.title,
		summary: input.summary,
		prepMins: input.prepMins,
		cookMins: input.cookMins,
		servings: input.servings,
		yieldText: (input.yieldText ?? '').trim(),
		imageKey: input.imageKey,
		placeholderTheme: input.placeholderTheme,
		texturesJson: input.textures,
		servingTemp: input.servingTemp,
		isSeparatedFriendly: input.isSeparatedFriendly,
		allergensJson: Array.from(derivedAllergens),
		createdAt: now,
		updatedAt: now
	});

	if (matchedIngs.length > 0) {
		const ingRows = matchedIngs.map(({ item, canonical }, idx) => ({
			id: `ri_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
			recipeId: id,
			ingredientId: canonical?.id ?? null,
			rawName: item.rawName.trim(),
			quantity: item.quantity,
			unit: item.unit.trim(),
			prepNote: item.prepNote.trim(),
			groupName: (item.groupName ?? '').trim(),
			isOptional: item.isOptional,
			sortOrder: idx
		}));
		for (let i = 0; i < ingRows.length; i += 8) {
			await db.insert(recipeIngredients).values(ingRows.slice(i, i + 8));
		}
	}

	if (input.sourceType === 'internal' && input.steps.length > 0) {
		const stepRows = input.steps.map((step, idx) => ({
			id: `rs_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
			recipeId: id,
			stepNumber: idx + 1,
			instruction: step.instruction.trim(),
			fussyEaterTip: step.fussyEaterTip?.trim() || null
		}));
		for (let i = 0; i < stepRows.length; i += 15) {
			await db.insert(recipeSteps).values(stepRows.slice(i, i + 15));
		}
	}

	const tagBySlug = new Map(allTags.map((t) => [t.slug, t.id]));
	const tagValues = input.tagSlugs
		.map((s) => tagBySlug.get(s))
		.filter((tid): tid is string => Boolean(tid))
		.map((tagId) => ({ recipeId: id, tagId }));

	if (tagValues.length > 0) {
		await db.insert(recipeTags).values(tagValues);
	}

	return { id, slug };
}

export async function updateRecipe(
	db: Database,
	recipeId: string,
	householdId: string,
	input: UpsertRecipeInput
): Promise<{ slug: string } | null> {
	const existing = await db
		.select()
		.from(recipes)
		.where(and(eq(recipes.id, recipeId), eq(recipes.householdId, householdId)))
		.limit(1);

	if (!existing[0]) return null;

	const slug =
		existing[0].title.trim().toLowerCase() === input.title.trim().toLowerCase()
			? existing[0].slug
			: await generateUniqueRecipeSlug(db, input.title, recipeId);

	const now = Math.floor(Date.now() / 1000);
	const [allIngs, allTags] = await Promise.all([
		db.select().from(ingredients),
		db.select().from(tags)
	]);

	const matchedIngs = input.ingredients.map((item) => {
		const canonical = findCanonicalIngredient(item.rawName, allIngs);
		return { item, canonical };
	});

	const derivedAllergens = new Set<string>(input.allergens.map(normalizeAllergen));
	for (const { canonical } of matchedIngs) {
		for (const a of canonical?.allergensJson ?? []) {
			derivedAllergens.add(normalizeAllergen(a));
		}
	}

	await db
		.update(recipes)
		.set({
			slug,
			visibility: input.visibility,
			sourceType: input.sourceType,
			sourceUrl: input.sourceType === 'external' ? input.sourceUrl : null,
			sourceReferenceJson: input.sourceType === 'external' ? (input.sourceReference ?? null) : null,
			title: input.title,
			summary: input.summary,
			prepMins: input.prepMins,
			cookMins: input.cookMins,
			servings: input.servings,
			yieldText: (input.yieldText ?? '').trim(),
			imageKey: input.imageKey,
			placeholderTheme: input.placeholderTheme,
			texturesJson: input.textures,
			servingTemp: input.servingTemp,
			isSeparatedFriendly: input.isSeparatedFriendly,
			allergensJson: Array.from(derivedAllergens),
			updatedAt: now
		})
		.where(eq(recipes.id, recipeId));

	// Replace child rows cleanly
	await Promise.all([
		db.delete(recipeIngredients).where(eq(recipeIngredients.recipeId, recipeId)),
		db.delete(recipeSteps).where(eq(recipeSteps.recipeId, recipeId)),
		db.delete(recipeTags).where(eq(recipeTags.recipeId, recipeId))
	]);

	if (matchedIngs.length > 0) {
		const ingRows = matchedIngs.map(({ item, canonical }, idx) => ({
			id: `ri_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
			recipeId,
			ingredientId: canonical?.id ?? null,
			rawName: item.rawName.trim(),
			quantity: item.quantity,
			unit: item.unit.trim(),
			prepNote: item.prepNote.trim(),
			groupName: (item.groupName ?? '').trim(),
			isOptional: item.isOptional,
			sortOrder: idx
		}));
		for (let i = 0; i < ingRows.length; i += 8) {
			await db.insert(recipeIngredients).values(ingRows.slice(i, i + 8));
		}
	}

	if (input.sourceType === 'internal' && input.steps.length > 0) {
		const stepRows = input.steps.map((step, idx) => ({
			id: `rs_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
			recipeId,
			stepNumber: idx + 1,
			instruction: step.instruction.trim(),
			fussyEaterTip: step.fussyEaterTip?.trim() || null
		}));
		for (let i = 0; i < stepRows.length; i += 15) {
			await db.insert(recipeSteps).values(stepRows.slice(i, i + 15));
		}
	}

	const tagBySlug = new Map(allTags.map((t) => [t.slug, t.id]));
	const tagValues = input.tagSlugs
		.map((s) => tagBySlug.get(s))
		.filter((tid): tid is string => Boolean(tid))
		.map((tagId) => ({ recipeId, tagId }));

	if (tagValues.length > 0) {
		await db.insert(recipeTags).values(tagValues);
	}

	return { slug };
}
