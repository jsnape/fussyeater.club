import { writeFileSync, mkdirSync } from 'node:fs';
import { SEED_INGREDIENTS, SEED_RECIPES, SEED_TAGS, DEMO_EATERS } from './seed-data';
import { hashPassword } from '../auth/password';

function sqlStr(val: string | null | undefined): string {
	if (val === null || val === undefined) return 'NULL';
	return `'${val.replace(/'/g, "''")}'`;
}

function sqlJson(val: unknown): string {
	return sqlStr(JSON.stringify(val));
}

async function main() {
	const now = Math.floor(Date.now() / 1000);
	const demoHash = await hashPassword('fussy1234');

	const lines: string[] = [
		'-- Auto-generated idempotent seed for local D1 development',
		'PRAGMA foreign_keys = ON;'
	];

	// Demo user & household (demo@fussyeater.club / fussy1234)
	lines.push(
		`INSERT OR IGNORE INTO users (id, email, name, password_hash, role, created_at) VALUES ('user-demo', 'demo@fussyeater.club', 'Sam', ${sqlStr(demoHash)}, 'admin', ${now});`
	);
	lines.push(
		`UPDATE users SET password_hash = ${sqlStr(demoHash)}, name = 'Sam' WHERE id = 'user-demo' AND password_hash = 'seed-placeholder';`
	);
	lines.push(
		`INSERT OR IGNORE INTO households (id, name, slug, created_by, created_at) VALUES ('hh-demo', 'The Demo Kitchen', 'demo-kitchen', 'user-demo', ${now});`
	);
	lines.push(
		`INSERT OR IGNORE INTO household_members (household_id, user_id, role, joined_at) VALUES ('hh-demo', 'user-demo', 'owner', ${now});`
	);

	// Tags
	for (const tag of SEED_TAGS) {
		lines.push(
			`INSERT OR IGNORE INTO tags (id, slug, label, category) VALUES (${sqlStr(tag.id)}, ${sqlStr(tag.slug)}, ${sqlStr(tag.label)}, ${sqlStr(tag.category)});`
		);
	}

	// Canonical ingredients
	const slugToIngredientId = new Map<string, string>();
	for (const ing of SEED_INGREDIENTS) {
		slugToIngredientId.set(ing.slug, ing.id);
		lines.push(
			`INSERT OR IGNORE INTO ingredients (id, slug, name, aisle_category, food_group, plant_colour, aliases_json, description, allergens_json, is_verified, created_at) VALUES (${sqlStr(ing.id)}, ${sqlStr(ing.slug)}, ${sqlStr(ing.name)}, ${sqlStr(ing.aisleCategory)}, ${sqlStr(ing.foodGroup)}, ${sqlStr(ing.plantColour ?? null)}, ${sqlJson(ing.aliases ?? [])}, '', ${sqlJson(ing.allergens)}, 1, ${now});`
		);
		lines.push(
			`UPDATE ingredients SET food_group = ${sqlStr(ing.foodGroup)}, plant_colour = ${sqlStr(ing.plantColour ?? null)}, aliases_json = ${sqlJson(ing.aliases ?? [])}, allergens_json = ${sqlJson(ing.allergens)} WHERE id = ${sqlStr(ing.id)};`
		);
	}

	// Demo Eater Profiles & Preferences
	DEMO_EATERS.forEach((eater, idx) => {
		lines.push(
			`INSERT OR IGNORE INTO eater_profiles (id, household_id, name, avatar_emoji, avatar_color, notes, sort_order, created_at) VALUES (${sqlStr(eater.id)}, 'hh-demo', ${sqlStr(eater.name)}, ${sqlStr(eater.avatarEmoji)}, ${sqlStr(eater.avatarColor)}, ${sqlStr(eater.notes)}, ${idx}, ${now});`
		);
		eater.preferences.forEach((pref, pIdx) => {
			const prefId = `pref-${eater.id}-${pIdx}`;
			const ingId = pref.ingredientSlug
				? (slugToIngredientId.get(pref.ingredientSlug) ?? null)
				: null;
			lines.push(
				`INSERT OR IGNORE INTO eater_preferences (id, eater_profile_id, kind, value, ingredient_id, severity, allergy_severity, note, created_at) VALUES (${sqlStr(prefId)}, ${sqlStr(eater.id)}, ${sqlStr(pref.kind)}, ${sqlStr(pref.value)}, ${sqlStr(ingId)}, ${sqlStr(pref.severity)}, ${sqlStr(pref.kind === 'allergy' ? 'severe' : null)}, '', ${now});`
			);
			if (pref.kind === 'allergy') {
				lines.push(
					`UPDATE eater_preferences SET allergy_severity = 'severe' WHERE id = ${sqlStr(prefId)} AND allergy_severity IS NULL;`
				);
			}
		});
	});

	// Recipes, ingredients, steps, tags
	const tagSlugToId = new Map(SEED_TAGS.map((t) => [t.slug, t.id]));

	for (const rec of SEED_RECIPES) {
		lines.push(
			`INSERT OR IGNORE INTO recipes (id, slug, household_id, author_id, visibility, source_type, source_url, source_reference_json, title, summary, prep_mins, cook_mins, servings, yield_text, image_key, placeholder_theme, textures_json, serving_temp, is_separated_friendly, allergens_json, created_at, updated_at) VALUES (${sqlStr(rec.id)}, ${sqlStr(rec.slug)}, 'hh-demo', 'user-demo', ${sqlStr(rec.visibility)}, ${sqlStr(rec.sourceType)}, ${sqlStr(rec.sourceUrl ?? null)}, ${rec.sourceReference ? sqlJson(rec.sourceReference) : 'NULL'}, ${sqlStr(rec.title)}, ${sqlStr(rec.summary)}, ${rec.prepMins}, ${rec.cookMins}, ${rec.servings}, ${sqlStr(rec.yieldText ?? '')}, NULL, ${sqlStr(rec.placeholderTheme)}, ${sqlJson(rec.textures)}, ${sqlStr(rec.servingTemp)}, ${rec.isSeparatedFriendly ? 1 : 0}, ${sqlJson(rec.allergens)}, ${now}, ${now});`
		);
		lines.push(
			`UPDATE recipes SET yield_text = ${sqlStr(rec.yieldText ?? '')}, source_reference_json = ${rec.sourceReference ? sqlJson(rec.sourceReference) : 'NULL'} WHERE id = ${sqlStr(rec.id)};`
		);

		rec.ingredients.forEach((ing, idx) => {
			const ingId = ing.ingredientSlug
				? (slugToIngredientId.get(ing.ingredientSlug) ?? null)
				: null;
			const rowId = `ri-${rec.id}-${idx}`;
			lines.push(
				`INSERT OR IGNORE INTO recipe_ingredients (id, recipe_id, ingredient_id, raw_name, quantity, unit, prep_note, group_name, is_optional, sort_order) VALUES (${sqlStr(rowId)}, ${sqlStr(rec.id)}, ${sqlStr(ingId)}, ${sqlStr(ing.rawName)}, ${ing.quantity ?? 'NULL'}, ${sqlStr(ing.unit)}, ${sqlStr(ing.prepNote ?? '')}, ${sqlStr(ing.groupName ?? '')}, ${ing.isOptional ? 1 : 0}, ${idx});`
			);
			if (ing.groupName) {
				lines.push(
					`UPDATE recipe_ingredients SET group_name = ${sqlStr(ing.groupName)} WHERE id = ${sqlStr(rowId)};`
				);
			}
		});

		rec.steps.forEach((step, idx) => {
			const stepId = `rs-${rec.id}-${idx + 1}`;
			lines.push(
				`INSERT OR IGNORE INTO recipe_steps (id, recipe_id, step_number, instruction, fussy_eater_tip) VALUES (${sqlStr(stepId)}, ${sqlStr(rec.id)}, ${idx + 1}, ${sqlStr(step.instruction)}, ${sqlStr(step.fussyEaterTip ?? null)});`
			);
		});

		for (const tagSlug of rec.tags) {
			const tagId = tagSlugToId.get(tagSlug);
			if (tagId) {
				lines.push(
					`INSERT OR IGNORE INTO recipe_tags (recipe_id, tag_id) VALUES (${sqlStr(rec.id)}, ${sqlStr(tagId)});`
				);
			}
		}
	}

	mkdirSync('scripts', { recursive: true });
	writeFileSync('scripts/seed.sql', `${lines.join('\n')}\n`, 'utf8');
	console.log(`Generated scripts/seed.sql with ${lines.length} statements.`);
}

main();
