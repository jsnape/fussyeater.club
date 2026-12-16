import { eq, isNull } from 'drizzle-orm';
import type { Database } from './db';
import { ingredients, recipeIngredients } from './db/schema';
import {
	foodGroupToAisle,
	isPlantFoodGroup,
	mergeDefaultAllergens,
	normalizeAllergen,
	type FoodGroup,
	type PlantColour
} from '#lib/domain/allergens';
import { pluralVariants, findCanonicalIngredient } from '#lib/domain/plural-variants';
import { slugify } from './households';

export interface UnmappedIngredientSummary {
	name: string;
	recipeCount: number;
}

export interface CreateIngredientInput {
	name: string;
	foodGroup: FoodGroup;
	aisleCategory?: 'produce' | 'dairy' | 'meat_fish' | 'pantry' | 'bakery' | 'frozen' | 'spices' | 'other';
	plantColour?: PlantColour | null;
	allergens?: string[];
	aliases?: string[];
	description?: string;
}

export async function getUnmappedIngredients(db: Database): Promise<UnmappedIngredientSummary[]> {
	const [recIngs, canonicals] = await Promise.all([
		db
			.select({
				recipeId: recipeIngredients.recipeId,
				rawName: recipeIngredients.rawName
			})
			.from(recipeIngredients),
		db.select().from(ingredients)
	]);

	const knownVariants = new Set<string>();
	for (const ing of canonicals) {
		for (const v of pluralVariants(ing.name)) knownVariants.add(v);
		knownVariants.add(ing.slug.toLowerCase());
		for (const alias of ing.aliasesJson ?? []) {
			for (const v of pluralVariants(alias)) knownVariants.add(v);
		}
	}

	const recipesByName = new Map<string, Set<string>>();

	for (const row of recIngs) {
		const norm = row.rawName.trim().toLowerCase();
		if (!norm) continue;
		const variants = pluralVariants(norm);
		const matched = [...variants].some((v) => knownVariants.has(v));
		if (!matched) {
			let set = recipesByName.get(norm);
			if (!set) {
				set = new Set<string>();
				recipesByName.set(norm, set);
			}
			set.add(row.recipeId);
		}
	}

	const unmapped: UnmappedIngredientSummary[] = [];
	for (const [name, recipeSet] of recipesByName.entries()) {
		unmapped.push({ name, recipeCount: recipeSet.size });
	}

	unmapped.sort((a, b) => b.recipeCount - a.recipeCount || a.name.localeCompare(b.name));
	return unmapped;
}

export async function linkMatchingRecipeIngredients(db: Database): Promise<number> {
	const [unlinked, canonicals] = await Promise.all([
		db
			.select({ id: recipeIngredients.id, rawName: recipeIngredients.rawName })
			.from(recipeIngredients)
			.where(isNull(recipeIngredients.ingredientId)),
		db.select().from(ingredients)
	]);

	let linked = 0;
	for (const row of unlinked) {
		const match = findCanonicalIngredient(row.rawName, canonicals);
		if (match) {
			await db
				.update(recipeIngredients)
				.set({ ingredientId: match.id })
				.where(eq(recipeIngredients.id, row.id));
			linked += 1;
		}
	}
	return linked;
}

export async function createCanonicalIngredient(
	db: Database,
	input: CreateIngredientInput
): Promise<{ ok: true; id: string; slug: string } | { ok: false; error: string }> {
	const name = input.name.trim();
	if (!name) return { ok: false, error: 'Ingredient name is required.' };

	const slug = slugify(name);
	const existing = await db
		.select({ id: ingredients.id })
		.from(ingredients)
		.where(eq(ingredients.slug, slug))
		.limit(1);

	if (existing.length > 0) {
		return { ok: false, error: `Ingredient "${name}" already exists.` };
	}

	const allergens = mergeDefaultAllergens(input.foodGroup, input.allergens ?? []);
	const aliases = Array.from(
		new Set(
			(input.aliases ?? [])
				.map((a) => a.trim().toLowerCase())
				.filter((a) => a.length > 0 && a !== name.toLowerCase())
		)
	);
	const plantColour = isPlantFoodGroup(input.foodGroup) ? (input.plantColour ?? null) : null;
	const aisleCategory = input.aisleCategory ?? foodGroupToAisle(input.foodGroup);
	const id = `ing_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
	const now = Math.floor(Date.now() / 1000);

	await db.insert(ingredients).values({
		id,
		slug,
		name,
		foodGroup: input.foodGroup,
		aisleCategory,
		plantColour,
		aliasesJson: aliases,
		description: (input.description ?? '').trim(),
		allergensJson: allergens.map(normalizeAllergen),
		isVerified: true,
		createdAt: now
	});

	await linkMatchingRecipeIngredients(db);
	return { ok: true, id, slug };
}

export async function addAliasToIngredient(
	db: Database,
	ingredientId: string,
	rawAlias: string
): Promise<{ ok: true } | { ok: false; error: string }> {
	const alias = rawAlias.trim().toLowerCase();
	if (!alias) return { ok: false, error: 'Alias cannot be empty.' };

	const all = await db.select().from(ingredients);
	const target = all.find((i) => i.id === ingredientId);
	if (!target) return { ok: false, error: 'Canonical ingredient not found.' };

	if (target.name.toLowerCase() === alias) {
		return { ok: false, error: 'Cannot add an ingredient’s own name as an alias.' };
	}

	const existingAliases = (target.aliasesJson ?? []).map((a) => a.toLowerCase());
	if (existingAliases.includes(alias)) {
		return { ok: true };
	}

	const conflict = all.find(
		(other) =>
			other.id !== ingredientId &&
			(other.name.toLowerCase() === alias ||
				(other.aliasesJson ?? []).some((a) => a.toLowerCase() === alias))
	);
	if (conflict) {
		return { ok: false, error: `"${alias}" is already mapped to ${conflict.name}.` };
	}

	await db
		.update(ingredients)
		.set({ aliasesJson: [...existingAliases, alias] })
		.where(eq(ingredients.id, ingredientId));

	await linkMatchingRecipeIngredients(db);
	return { ok: true };
}
