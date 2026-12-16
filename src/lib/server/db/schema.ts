import {
	sqliteTable,
	text,
	integer,
	real,
	primaryKey,
	index
} from 'drizzle-orm/sqlite-core';

export const users = sqliteTable('users', {
	id: text('id').primaryKey(),
	email: text('email').notNull().unique(),
	name: text('name').notNull(),
	passwordHash: text('password_hash').notNull(),
	role: text('role', { enum: ['user', 'admin'] })
		.notNull()
		.default('user'),
	createdAt: integer('created_at').notNull()
});

export const sessions = sqliteTable(
	'sessions',
	{
		idHash: text('id_hash').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		expiresAt: integer('expires_at').notNull(),
		createdAt: integer('created_at').notNull()
	},
	(t) => [index('sessions_user_idx').on(t.userId)]
);

export const passwordResetTokens = sqliteTable(
	'password_reset_tokens',
	{
		tokenHash: text('token_hash').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		expiresAt: integer('expires_at').notNull(),
		usedAt: integer('used_at'),
		createdAt: integer('created_at').notNull()
	},
	(t) => [index('password_reset_user_idx').on(t.userId)]
);

export const households = sqliteTable('households', {
	id: text('id').primaryKey(),
	name: text('name').notNull(),
	slug: text('slug').notNull().unique(),
	createdBy: text('created_by')
		.notNull()
		.references(() => users.id, { onDelete: 'restrict' }),
	createdAt: integer('created_at').notNull()
});

export const householdMembers = sqliteTable(
	'household_members',
	{
		householdId: text('household_id')
			.notNull()
			.references(() => households.id, { onDelete: 'cascade' }),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		role: text('role', { enum: ['owner', 'member'] })
			.notNull()
			.default('member'),
		joinedAt: integer('joined_at').notNull()
	},
	(t) => [
		primaryKey({ columns: [t.householdId, t.userId] }),
		index('hm_user_idx').on(t.userId)
	]
);

export const householdInvites = sqliteTable(
	'household_invites',
	{
		id: text('id').primaryKey(),
		householdId: text('household_id')
			.notNull()
			.references(() => households.id, { onDelete: 'cascade' }),
		code: text('code').notNull().unique(),
		createdBy: text('created_by')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		expiresAt: integer('expires_at').notNull(),
		maxUses: integer('max_uses').notNull().default(5),
		useCount: integer('use_count').notNull().default(0),
		revokedAt: integer('revoked_at'),
		createdAt: integer('created_at').notNull()
	},
	(t) => [index('invites_household_idx').on(t.householdId)]
);

export const ingredients = sqliteTable('ingredients', {
	id: text('id').primaryKey(),
	slug: text('slug').notNull().unique(),
	name: text('name').notNull(),
	aisleCategory: text('aisle_category', {
		enum: ['produce', 'dairy', 'meat_fish', 'pantry', 'bakery', 'frozen', 'spices', 'other']
	})
		.notNull()
		.default('other'),
	foodGroup: text('food_group', {
		enum: [
			'dairy',
			'meat',
			'poultry',
			'fish',
			'shellfish',
			'grain',
			'fruit',
			'vegetable',
			'herb',
			'spice',
			'legume',
			'nut',
			'seed',
			'oil',
			'condiment',
			'sweetener',
			'other'
		]
	})
		.notNull()
		.default('other'),
	plantColour: text('plant_colour', {
		enum: ['red', 'orange', 'yellow', 'green', 'blue-purple', 'white-brown', 'multicolour']
	}),
	aliasesJson: text('aliases_json', { mode: 'json' })
		.$type<string[]>()
		.notNull()
		.default([]),
	description: text('description').notNull().default(''),
	allergensJson: text('allergens_json', { mode: 'json' })
		.$type<string[]>()
		.notNull()
		.default([]),
	isVerified: integer('is_verified', { mode: 'boolean' }).notNull().default(true),
	createdAt: integer('created_at').notNull()
});

export const eaterProfiles = sqliteTable(
	'eater_profiles',
	{
		id: text('id').primaryKey(),
		householdId: text('household_id')
			.notNull()
			.references(() => households.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		avatarEmoji: text('avatar_emoji').notNull().default('🐻'),
		avatarColor: text('avatar_color').notNull().default('#C84B31'),
		notes: text('notes').notNull().default(''),
		sortOrder: integer('sort_order').notNull().default(0),
		createdAt: integer('created_at').notNull()
	},
	(t) => [index('eater_profiles_household_idx').on(t.householdId)]
);

export const eaterPreferences = sqliteTable(
	'eater_preferences',
	{
		id: text('id').primaryKey(),
		eaterProfileId: text('eater_profile_id')
			.notNull()
			.references(() => eaterProfiles.id, { onDelete: 'cascade' }),
		kind: text('kind', {
			enum: ['allergy', 'dislike', 'texture_avoid', 'safe_food']
		}).notNull(),
		value: text('value').notNull(),
		ingredientId: text('ingredient_id').references(() => ingredients.id, {
			onDelete: 'set null'
		}),
		severity: text('severity', { enum: ['hard', 'soft'] })
			.notNull()
			.default('soft'),
		allergySeverity: text('allergy_severity', { enum: ['severe', 'moderate', 'mild'] }),
		note: text('note').notNull().default(''),
		createdAt: integer('created_at').notNull()
	},
	(t) => [index('eater_prefs_profile_idx').on(t.eaterProfileId)]
);

export interface RecipeSourceReference {
	url?: string;
	bookTitle?: string;
	author?: string;
	page?: string;
}

export const recipes = sqliteTable(
	'recipes',
	{
		id: text('id').primaryKey(),
		slug: text('slug').notNull().unique(),
		householdId: text('household_id').references(() => households.id, {
			onDelete: 'set null'
		}),
		authorId: text('author_id').references(() => users.id, {
			onDelete: 'set null'
		}),
		visibility: text('visibility', { enum: ['household', 'public'] })
			.notNull()
			.default('household'),
		sourceType: text('source_type', { enum: ['internal', 'external'] })
			.notNull()
			.default('internal'),
		sourceUrl: text('source_url'),
		sourceReferenceJson: text('source_reference_json', { mode: 'json' }).$type<
			RecipeSourceReference | null
		>(),
		title: text('title').notNull(),
		summary: text('summary').notNull().default(''),
		prepMins: integer('prep_mins').notNull().default(15),
		cookMins: integer('cook_mins').notNull().default(20),
		servings: integer('servings').notNull().default(4),
		yieldText: text('yield_text').notNull().default(''),
		imageKey: text('image_key'),
		placeholderTheme: text('placeholder_theme', {
			enum: ['pasta', 'bowl', 'bake', 'crunch', 'soup', 'sweet']
		})
			.notNull()
			.default('bowl'),
		texturesJson: text('textures_json', { mode: 'json' })
			.$type<string[]>()
			.notNull()
			.default([]),
		servingTemp: text('serving_temp', { enum: ['warm', 'cold', 'room-temp'] })
			.notNull()
			.default('warm'),
		isSeparatedFriendly: integer('is_separated_friendly', { mode: 'boolean' })
			.notNull()
			.default(false),
		allergensJson: text('allergens_json', { mode: 'json' })
			.$type<string[]>()
			.notNull()
			.default([]),
		createdAt: integer('created_at').notNull(),
		updatedAt: integer('updated_at').notNull()
	},
	(t) => [
		index('recipes_visibility_idx').on(t.visibility),
		index('recipes_household_idx').on(t.householdId)
	]
);

export const recipeIngredients = sqliteTable(
	'recipe_ingredients',
	{
		id: text('id').primaryKey(),
		recipeId: text('recipe_id')
			.notNull()
			.references(() => recipes.id, { onDelete: 'cascade' }),
		ingredientId: text('ingredient_id').references(() => ingredients.id, {
			onDelete: 'set null'
		}),
		rawName: text('raw_name').notNull(),
		quantity: real('quantity'),
		unit: text('unit').notNull().default(''),
		prepNote: text('prep_note').notNull().default(''),
		groupName: text('group_name').notNull().default(''),
		isOptional: integer('is_optional', { mode: 'boolean' }).notNull().default(false),
		sortOrder: integer('sort_order').notNull().default(0)
	},
	(t) => [index('recipe_ingredients_recipe_idx').on(t.recipeId)]
);

export const recipeSteps = sqliteTable(
	'recipe_steps',
	{
		id: text('id').primaryKey(),
		recipeId: text('recipe_id')
			.notNull()
			.references(() => recipes.id, { onDelete: 'cascade' }),
		stepNumber: integer('step_number').notNull(),
		instruction: text('instruction').notNull(),
		fussyEaterTip: text('fussy_eater_tip')
	},
	(t) => [index('recipe_steps_recipe_idx').on(t.recipeId)]
);

export const tags = sqliteTable('tags', {
	id: text('id').primaryKey(),
	slug: text('slug').notNull().unique(),
	label: text('label').notNull(),
	category: text('category', {
		enum: ['meal', 'sensory', 'dietary', 'speed', 'kid-appeal']
	})
		.notNull()
		.default('kid-appeal')
});

export const recipeTags = sqliteTable(
	'recipe_tags',
	{
		recipeId: text('recipe_id')
			.notNull()
			.references(() => recipes.id, { onDelete: 'cascade' }),
		tagId: text('tag_id')
			.notNull()
			.references(() => tags.id, { onDelete: 'cascade' })
	},
	(t) => [primaryKey({ columns: [t.recipeId, t.tagId] })]
);

export const householdRecipeNotes = sqliteTable(
	'household_recipe_notes',
	{
		householdId: text('household_id')
			.notNull()
			.references(() => households.id, { onDelete: 'cascade' }),
		recipeId: text('recipe_id')
			.notNull()
			.references(() => recipes.id, { onDelete: 'cascade' }),
		isFavorite: integer('is_favorite', { mode: 'boolean' }).notNull().default(false),
		eaterVerdictsJson: text('eater_verdicts_json', { mode: 'json' })
			.$type<Record<string, 'loved' | 'ok' | 'tweak' | 'nope'>>()
			.notNull()
			.default({}),
		notes: text('notes').notNull().default(''),
		updatedAt: integer('updated_at').notNull()
	},
	(t) => [primaryKey({ columns: [t.householdId, t.recipeId] })]
);

export const mealPlanEntries = sqliteTable(
	'meal_plan_entries',
	{
		id: text('id').primaryKey(),
		householdId: text('household_id')
			.notNull()
			.references(() => households.id, { onDelete: 'cascade' }),
		planDate: text('plan_date').notNull(), // YYYY-MM-DD
		mealSlot: text('meal_slot', {
			enum: ['breakfast', 'lunch', 'dinner', 'snack']
		}).notNull(),
		recipeId: text('recipe_id').references(() => recipes.id, {
			onDelete: 'set null'
		}),
		customTitle: text('custom_title'),
		servingsOverride: integer('servings_override'),
		absentMemberIdsJson: text('absent_member_ids_json', { mode: 'json' })
			.$type<string[]>()
			.notNull()
			.default([]),
		guestCovers: integer('guest_covers').notNull().default(0),
		notes: text('notes').notNull().default(''),
		createdAt: integer('created_at').notNull()
	},
	(t) => [index('meal_plan_household_date_idx').on(t.householdId, t.planDate)]
);

export const shoppingLists = sqliteTable(
	'shopping_lists',
	{
		id: text('id').primaryKey(),
		householdId: text('household_id')
			.notNull()
			.references(() => households.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		startDate: text('start_date'),
		endDate: text('end_date'),
		status: text('status', { enum: ['active', 'archived'] })
			.notNull()
			.default('active'),
		createdAt: integer('created_at').notNull()
	},
	(t) => [index('shopping_lists_household_idx').on(t.householdId)]
);

export const shoppingListItems = sqliteTable(
	'shopping_list_items',
	{
		id: text('id').primaryKey(),
		listId: text('list_id')
			.notNull()
			.references(() => shoppingLists.id, { onDelete: 'cascade' }),
		ingredientId: text('ingredient_id').references(() => ingredients.id, {
			onDelete: 'set null'
		}),
		label: text('label').notNull(),
		quantity: real('quantity'),
		unit: text('unit').notNull().default(''),
		aisleCategory: text('aisle_category', {
			enum: ['produce', 'dairy', 'meat_fish', 'pantry', 'bakery', 'frozen', 'spices', 'other']
		})
			.notNull()
			.default('other'),
		checked: integer('checked', { mode: 'boolean' }).notNull().default(false),
		sourceRecipeIdsJson: text('source_recipe_ids_json', { mode: 'json' })
			.$type<string[]>()
			.notNull()
			.default([]),
		allergenFlagsJson: text('allergen_flags_json', { mode: 'json' })
			.$type<string[]>()
			.notNull()
			.default([]),
		sortOrder: integer('sort_order').notNull().default(0)
	},
	(t) => [index('shopping_items_list_idx').on(t.listId)]
);
