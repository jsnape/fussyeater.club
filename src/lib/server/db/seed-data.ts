import type { FoodGroup, PlantColour } from '#lib/domain/allergens';

export interface SeedIngredient {
	id: string;
	slug: string;
	name: string;
	aisleCategory:
		| 'produce'
		| 'dairy'
		| 'meat_fish'
		| 'pantry'
		| 'bakery'
		| 'frozen'
		| 'spices'
		| 'other';
	foodGroup: FoodGroup;
	plantColour?: PlantColour | null;
	aliases?: string[];
	allergens: string[];
}

export interface SeedRecipe {
	id: string;
	slug: string;
	visibility: 'public' | 'household';
	sourceType: 'internal' | 'external';
	sourceUrl?: string;
	sourceReference?: { url?: string; bookTitle?: string; author?: string; page?: string };
	title: string;
	summary: string;
	prepMins: number;
	cookMins: number;
	servings: number;
	yieldText?: string;
	placeholderTheme: 'pasta' | 'bowl' | 'bake' | 'crunch' | 'soup' | 'sweet';
	textures: string[];
	servingTemp: 'warm' | 'cold' | 'room-temp';
	isSeparatedFriendly: boolean;
	allergens: string[];
	tags: string[];
	ingredients: Array<{
		ingredientSlug?: string;
		rawName: string;
		quantity: number | null;
		unit: string;
		prepNote?: string;
		groupName?: string;
		isOptional?: boolean;
	}>;
	steps: Array<{
		instruction: string;
		fussyEaterTip?: string;
	}>;
}

export const SEED_TAGS = [
	{ id: 'tag-dinner', slug: 'dinner', label: 'Weeknight Dinner', category: 'meal' as const },
	{ id: 'tag-lunch', slug: 'lunch', label: 'Lunchbox', category: 'meal' as const },
	{ id: 'tag-smooth', slug: 'smooth', label: 'Smooth & Blended', category: 'sensory' as const },
	{ id: 'tag-crunchy', slug: 'crunchy', label: 'Crunchy', category: 'sensory' as const },
	{
		id: 'tag-deconstructed',
		slug: 'deconstructed',
		label: 'Deconstructed',
		category: 'sensory' as const
	},
	{ id: 'tag-dairy-free', slug: 'dairy-free', label: 'Dairy-Free', category: 'dietary' as const },
	{
		id: 'tag-gluten-free',
		slug: 'gluten-free',
		label: 'Gluten-Free',
		category: 'dietary' as const
	},
	{ id: 'tag-nut-free', slug: 'nut-free', label: 'Nut-Free', category: 'dietary' as const },
	{ id: 'tag-quick', slug: 'under-25-min', label: 'Under 25 Min', category: 'speed' as const },
	{
		id: 'tag-hidden-veg',
		slug: 'hidden-veg',
		label: 'Hidden Veg',
		category: 'kid-appeal' as const
	}
];

export const SEED_INGREDIENTS: SeedIngredient[] = [
	{
		id: 'ing-pasta',
		slug: 'pasta',
		name: 'Pasta',
		aisleCategory: 'pantry',
		foodGroup: 'grain',
		aliases: ['pasta shapes', 'macaroni', 'fusilli', 'macaroni or fusilli'],
		allergens: ['gluten']
	},
	{
		id: 'ing-passata',
		slug: 'tomato-passata',
		name: 'Tomato passata',
		aisleCategory: 'pantry',
		foodGroup: 'vegetable',
		plantColour: 'red',
		aliases: ['smooth tomato passata', 'passata', 'tomatoes'],
		allergens: []
	},
	{
		id: 'ing-carrot',
		slug: 'carrot',
		name: 'Carrot',
		aisleCategory: 'produce',
		foodGroup: 'vegetable',
		plantColour: 'orange',
		aliases: ['carrots'],
		allergens: []
	},
	{
		id: 'ing-courgette',
		slug: 'courgette',
		name: 'Courgette',
		aisleCategory: 'produce',
		foodGroup: 'vegetable',
		plantColour: 'green',
		aliases: ['zucchini'],
		allergens: []
	},
	{
		id: 'ing-beef-mince',
		slug: 'beef-mince',
		name: 'Lean beef mince',
		aisleCategory: 'meat_fish',
		foodGroup: 'meat',
		aliases: ['beef mince', 'mild spiced beef mince'],
		allergens: []
	},
	{
		id: 'ing-chicken-breast',
		slug: 'chicken-breast',
		name: 'Chicken breast',
		aisleCategory: 'meat_fish',
		foodGroup: 'poultry',
		aliases: ['chicken breast strips', 'chicken'],
		allergens: []
	},
	{
		id: 'ing-cornflakes',
		slug: 'cornflakes',
		name: 'Crushed cornflakes',
		aisleCategory: 'pantry',
		foodGroup: 'grain',
		aliases: ['cornflakes'],
		allergens: []
	},
	{
		id: 'ing-egg',
		slug: 'egg',
		name: 'Egg',
		aisleCategory: 'dairy',
		foodGroup: 'other',
		aliases: ['eggs'],
		allergens: ['eggs']
	},
	{
		id: 'ing-cheddar',
		slug: 'cheddar-cheese',
		name: 'Cheddar cheese',
		aisleCategory: 'dairy',
		foodGroup: 'dairy',
		aliases: ['mild cheddar', 'mild cheddar cheese', 'grated mild cheddar'],
		allergens: ['dairy']
	},
	{
		id: 'ing-oat-milk',
		slug: 'oat-milk',
		name: 'Unsweetened oat milk',
		aisleCategory: 'dairy',
		foodGroup: 'grain',
		aliases: ['oat milk', 'milk or oat milk'],
		allergens: []
	},
	{
		id: 'ing-sweet-potato',
		slug: 'sweet-potato',
		name: 'Sweet potato',
		aisleCategory: 'produce',
		foodGroup: 'vegetable',
		plantColour: 'orange',
		aliases: ['sweet potatoes'],
		allergens: []
	},
	{
		id: 'ing-broccoli',
		slug: 'broccoli',
		name: 'Broccoli florets',
		aisleCategory: 'produce',
		foodGroup: 'vegetable',
		plantColour: 'green',
		aliases: ['broccoli', 'tiny broccoli florets'],
		allergens: []
	},
	{
		id: 'ing-mushrooms',
		slug: 'mushrooms',
		name: 'Chestnut mushrooms',
		aisleCategory: 'produce',
		foodGroup: 'vegetable',
		plantColour: 'white-brown',
		aliases: ['mushrooms', 'sautéed mushrooms'],
		allergens: []
	},
	{
		id: 'ing-rice',
		slug: 'basmati-rice',
		name: 'Basmati rice',
		aisleCategory: 'pantry',
		foodGroup: 'grain',
		aliases: ['rice'],
		allergens: []
	},
	{
		id: 'ing-salmon',
		slug: 'salmon-fillet',
		name: 'Salmon fillets',
		aisleCategory: 'meat_fish',
		foodGroup: 'fish',
		aliases: ['salmon'],
		allergens: ['fish']
	},
	{
		id: 'ing-cucumber',
		slug: 'cucumber',
		name: 'Cucumber',
		aisleCategory: 'produce',
		foodGroup: 'vegetable',
		plantColour: 'green',
		aliases: ['cucumber sticks'],
		allergens: []
	},
	{
		id: 'ing-tortilla',
		slug: 'soft-tortillas',
		name: 'Soft wheat tortillas',
		aisleCategory: 'bakery',
		foodGroup: 'grain',
		aliases: ['mini soft tortillas', 'tortillas'],
		allergens: ['gluten']
	},
	{
		id: 'ing-red-lentils',
		slug: 'red-lentils',
		name: 'Red split lentils',
		aisleCategory: 'pantry',
		foodGroup: 'legume',
		plantColour: 'orange',
		aliases: ['red lentils', 'lentils'],
		allergens: []
	},
	{
		id: 'ing-olive-oil',
		slug: 'olive-oil',
		name: 'Olive oil',
		aisleCategory: 'pantry',
		foodGroup: 'oil',
		aliases: ['olive oil spray'],
		allergens: []
	},
	{
		id: 'ing-banana',
		slug: 'banana',
		name: 'Ripe bananas',
		aisleCategory: 'produce',
		foodGroup: 'fruit',
		plantColour: 'yellow',
		aliases: ['banana', 'bananas'],
		allergens: []
	},
	{
		id: 'ing-oats',
		slug: 'rolled-oats',
		name: 'Rolled oats',
		aisleCategory: 'pantry',
		foodGroup: 'grain',
		aliases: ['oats'],
		allergens: []
	},
	{
		id: 'ing-blueberries',
		slug: 'blueberries',
		name: 'Blueberries',
		aisleCategory: 'produce',
		foodGroup: 'fruit',
		plantColour: 'blue-purple',
		aliases: ['fresh blueberries', 'frozen blueberries'],
		allergens: []
	},
	{
		id: 'ing-sweetcorn',
		slug: 'sweetcorn',
		name: 'Sweetcorn',
		aisleCategory: 'frozen',
		foodGroup: 'vegetable',
		plantColour: 'yellow',
		aliases: ['corn kernels', 'frozen sweetcorn'],
		allergens: []
	},
	{
		id: 'ing-peas',
		slug: 'garden-peas',
		name: 'Garden peas',
		aisleCategory: 'frozen',
		foodGroup: 'legume',
		plantColour: 'green',
		aliases: ['peas', 'frozen peas'],
		allergens: []
	},
	{
		id: 'ing-red-pepper',
		slug: 'red-bell-pepper',
		name: 'Red bell pepper',
		aisleCategory: 'produce',
		foodGroup: 'vegetable',
		plantColour: 'red',
		aliases: ['red pepper', 'sweet red pepper'],
		allergens: []
	},
	{
		id: 'ing-chickpeas',
		slug: 'chickpeas',
		name: 'Chickpeas',
		aisleCategory: 'pantry',
		foodGroup: 'legume',
		plantColour: 'white-brown',
		aliases: ['tinned chickpeas', 'canned chickpeas'],
		allergens: []
	},
	{
		id: 'ing-spinach',
		slug: 'baby-spinach',
		name: 'Baby spinach',
		aisleCategory: 'produce',
		foodGroup: 'vegetable',
		plantColour: 'green',
		aliases: ['spinach'],
		allergens: []
	},
	{
		id: 'ing-cod',
		slug: 'cod-fillets',
		name: 'Cod fillets',
		aisleCategory: 'meat_fish',
		foodGroup: 'fish',
		aliases: ['cod', 'white fish fillets'],
		allergens: ['fish']
	},
	{
		id: 'ing-polenta',
		slug: 'polenta',
		name: 'Fine polenta',
		aisleCategory: 'pantry',
		foodGroup: 'grain',
		plantColour: 'yellow',
		aliases: ['cornmeal', 'coarse polenta'],
		allergens: []
	},
	{
		id: 'ing-greek-yogurt',
		slug: 'greek-yogurt',
		name: 'Greek yogurt',
		aisleCategory: 'dairy',
		foodGroup: 'dairy',
		aliases: ['natural yogurt', 'yogurt'],
		allergens: ['dairy']
	},
	{
		id: 'ing-strawberries',
		slug: 'strawberries',
		name: 'Strawberries',
		aisleCategory: 'produce',
		foodGroup: 'fruit',
		plantColour: 'red',
		aliases: ['fresh strawberries'],
		allergens: []
	},
	{
		id: 'ing-butternut',
		slug: 'butternut-squash',
		name: 'Butternut squash',
		aisleCategory: 'produce',
		foodGroup: 'vegetable',
		plantColour: 'orange',
		aliases: ['squash'],
		allergens: []
	}
];

export const SEED_RECIPES: SeedRecipe[] = [
	{
		id: 'rec-velvet-bolognese',
		slug: 'velvet-hidden-veg-bolognese',
		visibility: 'public',
		sourceType: 'internal',
		title: 'Velvet Hidden-Veg Bolognese',
		summary:
			'Silky blended carrot and courgette tomato sauce with zero surprise chunks. Serve sauce on the side for cautious dippers.',
		prepMins: 10,
		cookMins: 25,
		servings: 4,
		placeholderTheme: 'pasta',
		textures: ['smooth', 'soft'],
		servingTemp: 'warm',
		isSeparatedFriendly: true,
		allergens: ['gluten'],
		tags: ['dinner', 'smooth', 'dairy-free', 'nut-free', 'hidden-veg'],
		ingredients: [
			{ ingredientSlug: 'pasta', rawName: 'Pasta shapes', quantity: 320, unit: 'g', groupName: 'Pasta' },
			{ ingredientSlug: 'beef-mince', rawName: 'Lean beef mince', quantity: 400, unit: 'g', groupName: 'Hidden-Veg Sauce' },
			{ ingredientSlug: 'tomato-passata', rawName: 'Smooth tomato passata', quantity: 500, unit: 'ml', groupName: 'Hidden-Veg Sauce' },
			{ ingredientSlug: 'carrot', rawName: 'Carrots', quantity: 2, unit: 'medium', prepNote: 'peeled & chopped', groupName: 'Hidden-Veg Sauce' },
			{ ingredientSlug: 'courgette', rawName: 'Courgette', quantity: 1, unit: 'medium', prepNote: 'peeled so no green flecks', groupName: 'Hidden-Veg Sauce' },
			{ ingredientSlug: 'olive-oil', rawName: 'Olive oil', quantity: 1, unit: 'tbsp', groupName: 'Hidden-Veg Sauce' }
		],
		steps: [
			{
				instruction: 'Simmer chopped carrot and peeled courgette in passata for 12 minutes until completely tender, then blend until totally velvety.',
				fussyEaterTip: 'Peeling the courgette keeps the sauce bright red with zero visible green flecks.'
			},
			{
				instruction: 'Brown the beef mince in olive oil, breaking it into fine crumbles, then stir in the blended sauce and simmer 10 minutes.'
			},
			{
				instruction: 'Cook pasta in salted water until tender and drain well.',
				fussyEaterTip: 'Scoop out plain pasta first and serve a small dipping bowl of sauce alongside for kids who prefer separated food.'
			}
		]
	},
	{
		id: 'rec-crispy-dippers',
		slug: 'golden-cornflake-chicken-dippers',
		visibility: 'public',
		sourceType: 'internal',
		title: 'Golden Cornflake Chicken Dippers',
		summary:
			'Ultra-crunchy oven-baked chicken strips with zero soggy coating, paired with sweet potato wedges and cool dipping bowls.',
		prepMins: 10,
		cookMins: 18,
		servings: 4,
		placeholderTheme: 'crunch',
		textures: ['crunchy', 'dry'],
		servingTemp: 'warm',
		isSeparatedFriendly: true,
		allergens: ['egg'],
		tags: ['dinner', 'crunchy', 'deconstructed', 'dairy-free', 'gluten-free', 'nut-free'],
		ingredients: [
			{ ingredientSlug: 'chicken-breast', rawName: 'Chicken breast strips', quantity: 500, unit: 'g' },
			{ ingredientSlug: 'cornflakes', rawName: 'Crushed cornflakes', quantity: 120, unit: 'g' },
			{ ingredientSlug: 'egg', rawName: 'Eggs', quantity: 2, unit: 'large', prepNote: 'beaten' },
			{ ingredientSlug: 'sweet-potato', rawName: 'Sweet potatoes', quantity: 2, unit: 'large', prepNote: 'cut into wedges' },
			{ ingredientSlug: 'olive-oil', rawName: 'Olive oil spray', quantity: 1, unit: 'tbsp' }
		],
		steps: [
			{
				instruction: 'Heat oven to 200°C. Toss sweet potato wedges with oil and roast for 10 minutes first.'
			},
			{
				instruction: 'Dip chicken strips into beaten egg, then press firmly into finely crushed cornflakes.',
				fussyEaterTip: 'Crush cornflakes to a fine crumb in a zip bag for an even, predictable crunch.'
			},
			{
				instruction: 'Bake dippers on a wire rack or lined tray for 16–18 minutes until crisp and golden.'
			}
		]
	},
	{
		id: 'rec-build-taco-board',
		slug: 'build-your-own-crunch-taco-board',
		visibility: 'public',
		sourceType: 'internal',
		title: 'Build-Your-Own Taco Board',
		summary:
			'Every component served in its own little bowl so nothing touches until they say so. Big win for mixed-age families.',
		prepMins: 12,
		cookMins: 10,
		servings: 4,
		placeholderTheme: 'bowl',
		textures: ['crunchy', 'soft', 'separated'],
		servingTemp: 'warm',
		isSeparatedFriendly: true,
		allergens: ['gluten', 'dairy'],
		tags: ['dinner', 'deconstructed', 'under-25-min', 'nut-free'],
		ingredients: [
			{ ingredientSlug: 'soft-tortillas', rawName: 'Mini soft tortillas', quantity: 8, unit: 'pieces' },
			{ ingredientSlug: 'beef-mince', rawName: 'Mild spiced beef mince', quantity: 400, unit: 'g' },
			{ ingredientSlug: 'cheddar-cheese', rawName: 'Grated mild cheddar', quantity: 120, unit: 'g', isOptional: true },
			{ ingredientSlug: 'cucumber', rawName: 'Cucumber sticks', quantity: 1, unit: 'whole' },
			{ ingredientSlug: 'mushrooms', rawName: 'Sautéed mushrooms', quantity: 150, unit: 'g', isOptional: true }
		],
		steps: [
			{
				instruction: 'Cook mince gently with a pinch of mild paprika and cumin until browned.'
			},
			{
				instruction: 'Arrange warm mini tortillas, mince, cucumber sticks, grated cheese, and optional mushrooms in separate bowls.',
				fussyEaterTip: 'Let kids build a deconstructed plate instead of folding a wrap if mixed fillings feel overwhelming.'
			}
		]
	},
	{
		id: 'rec-cheesy-broccoli-bake',
		slug: 'mild-cheesy-broccoli-pasta-bake',
		visibility: 'public',
		sourceType: 'internal',
		title: 'Mild Cheesy Broccoli Pasta Bake',
		summary:
			'Creamy cheddar sauce poured over tender pasta with tiny golden breadcrumb-free top. Comforting and mild.',
		prepMins: 10,
		cookMins: 25,
		servings: 4,
		placeholderTheme: 'bake',
		textures: ['creamy', 'soft'],
		servingTemp: 'warm',
		isSeparatedFriendly: false,
		allergens: ['gluten', 'dairy'],
		tags: ['dinner', 'smooth', 'nut-free'],
		ingredients: [
			{ ingredientSlug: 'pasta', rawName: 'Macaroni or fusilli', quantity: 300, unit: 'g' },
			{ ingredientSlug: 'cheddar-cheese', rawName: 'Mild cheddar cheese', quantity: 180, unit: 'g', prepNote: 'grated' },
			{ ingredientSlug: 'broccoli', rawName: 'Tiny broccoli florets', quantity: 200, unit: 'g' },
			{ ingredientSlug: 'oat-milk', rawName: 'Milk or oat milk', quantity: 350, unit: 'ml' }
		],
		steps: [
			{
				instruction: 'Boil pasta for 8 minutes, adding tiny broccoli florets for the final 3 minutes.',
				fussyEaterTip: 'Keep half the broccoli steamed on the side if green bits mixed into cheese sauce are a no-go.'
			},
			{
				instruction: 'Melt grated cheddar into warmed milk until silky, toss with pasta, and bake 15 minutes until lightly bubbling.'
			}
		]
	},
	{
		id: 'rec-sunshine-lentil-soup',
		slug: 'sunshine-carrot-lentil-soup',
		visibility: 'public',
		sourceType: 'internal',
		title: 'Sunshine Carrot & Red Lentil Soup',
		summary:
			'Naturally sweet, silky orange soup packed with gentle plant protein. Tastes great warm or at lukewarm mug temperature.',
		prepMins: 8,
		cookMins: 20,
		servings: 4,
		placeholderTheme: 'soup',
		textures: ['smooth'],
		servingTemp: 'warm',
		isSeparatedFriendly: true,
		allergens: [],
		tags: ['lunch', 'smooth', 'dairy-free', 'gluten-free', 'nut-free', 'hidden-veg'],
		ingredients: [
			{ ingredientSlug: 'carrot', rawName: 'Carrots', quantity: 4, unit: 'medium', prepNote: 'sliced' },
			{ ingredientSlug: 'red-lentils', rawName: 'Red split lentils', quantity: 150, unit: 'g', prepNote: 'rinsed' },
			{ ingredientSlug: 'sweet-potato', rawName: 'Sweet potato', quantity: 1, unit: 'medium', prepNote: 'diced' },
			{ ingredientSlug: 'olive-oil', rawName: 'Olive oil', quantity: 1, unit: 'tbsp' }
		],
		steps: [
			{
				instruction: 'Simmer carrots, sweet potato, and rinsed red lentils in 800ml water or mild veg stock for 18 minutes until completely soft.'
			},
			{
				instruction: 'Blend thoroughly until silky smooth and stir in a swirl of olive oil.',
				fussyEaterTip: 'Serve in a favourite mug with dry toast soldiers for dipping — often far less intimidating than a deep bowl.'
			}
		]
	},
	{
		id: 'rec-two-ingredient-pancakes',
		slug: 'soft-banana-oat-mini-pancakes',
		visibility: 'public',
		sourceType: 'internal',
		title: 'Soft Banana & Oat Mini Pancakes',
		summary:
			'Naturally sweet silver-dollar pancakes that pack neatly into lunchboxes and taste great at room temperature.',
		prepMins: 5,
		cookMins: 10,
		servings: 4,
		yieldText: 'Makes 16 mini pancakes',
		placeholderTheme: 'sweet',
		textures: ['soft'],
		servingTemp: 'room-temp',
		isSeparatedFriendly: true,
		allergens: ['eggs'],
		tags: ['lunch', 'under-25-min', 'dairy-free', 'gluten-free', 'nut-free'],
		ingredients: [
			{ ingredientSlug: 'banana', rawName: 'Ripe bananas', quantity: 2, unit: 'medium' },
			{ ingredientSlug: 'rolled-oats', rawName: 'Rolled oats', quantity: 100, unit: 'g' },
			{ ingredientSlug: 'egg', rawName: 'Eggs', quantity: 2, unit: 'large' },
			{ ingredientSlug: 'oat-milk', rawName: 'Oat milk', quantity: 60, unit: 'ml' }
		],
		steps: [
			{
				instruction: 'Blitz oats, bananas, eggs, and oat milk in a blender until smooth and lump-free.',
				fussyEaterTip: 'Blending removes any oat texture so the pancakes stay uniform and pillowy.'
			},
			{
				instruction: 'Cook tablespoon-sized mini pancakes in a lightly oiled non-stick pan for 1–2 minutes per side.'
			}
		]
	},
	{
		id: 'rec-polenta-fish-fingers',
		slug: 'crispy-polenta-fish-fingers',
		visibility: 'public',
		sourceType: 'internal',
		title: 'Crispy Polenta Fish Fingers & Mild Dip',
		summary:
			'Golden gluten-free polenta-crusted cod strips with a gentle cucumber yogurt dip served separately.',
		prepMins: 10,
		cookMins: 15,
		servings: 4,
		placeholderTheme: 'crunch',
		textures: ['crunchy', 'dry'],
		servingTemp: 'warm',
		isSeparatedFriendly: true,
		allergens: ['fish', 'eggs', 'dairy'],
		tags: ['dinner', 'crunchy', 'gluten-free', 'nut-free', 'under-25-min'],
		ingredients: [
			{ ingredientSlug: 'cod-fillets', rawName: 'Cod fillets', quantity: 450, unit: 'g', prepNote: 'cut into finger strips', groupName: 'Fish Fingers' },
			{ ingredientSlug: 'polenta', rawName: 'Fine polenta', quantity: 90, unit: 'g', groupName: 'Fish Fingers' },
			{ ingredientSlug: 'egg', rawName: 'Egg', quantity: 1, unit: 'large', prepNote: 'beaten', groupName: 'Fish Fingers' },
			{ ingredientSlug: 'olive-oil', rawName: 'Olive oil', quantity: 1, unit: 'tbsp', groupName: 'Fish Fingers' },
			{ ingredientSlug: 'greek-yogurt', rawName: 'Greek yogurt', quantity: 120, unit: 'g', groupName: 'Mild Dip', isOptional: true },
			{ ingredientSlug: 'cucumber', rawName: 'Cucumber', quantity: 0.5, unit: 'whole', prepNote: 'finely grated & squeezed dry', groupName: 'Mild Dip', isOptional: true }
		],
		steps: [
			{
				instruction: 'Heat oven to 200°C. Dip cod strips in beaten egg, coat in polenta, and place on an oiled baking tray.'
			},
			{
				instruction: 'Bake for 14–15 minutes until crisp and flaky inside. Serve dip in a small separate ramekin.',
				fussyEaterTip: 'Keep the yogurt dip completely optional — many kids prefer plain ketchup or no dip at all.'
			}
		]
	},
	{
		id: 'rec-blueberry-oat-muffins',
		slug: 'soft-blueberry-oat-breakfast-muffins',
		visibility: 'public',
		sourceType: 'internal',
		title: 'Soft Blueberry & Oat Breakfast Muffins',
		summary:
			'Gentle, naturally sweetened lunchbox muffins bursting with purple blueberries. Great cold or room temperature.',
		prepMins: 8,
		cookMins: 18,
		servings: 6,
		yieldText: 'Makes 12 muffins',
		placeholderTheme: 'sweet',
		textures: ['soft'],
		servingTemp: 'room-temp',
		isSeparatedFriendly: true,
		allergens: ['eggs'],
		tags: ['lunch', 'dairy-free', 'gluten-free', 'nut-free'],
		ingredients: [
			{ ingredientSlug: 'rolled-oats', rawName: 'Rolled oats', quantity: 180, unit: 'g' },
			{ ingredientSlug: 'banana', rawName: 'Ripe bananas', quantity: 2, unit: 'medium' },
			{ ingredientSlug: 'egg', rawName: 'Eggs', quantity: 2, unit: 'large' },
			{ ingredientSlug: 'oat-milk', rawName: 'Oat milk', quantity: 100, unit: 'ml' },
			{ ingredientSlug: 'blueberries', rawName: 'Blueberries', quantity: 140, unit: 'g' }
		],
		steps: [
			{
				instruction: 'Blend oats, bananas, eggs, and oat milk into a smooth batter, then gently fold in blueberries.'
			},
			{
				instruction: 'Divide into a 12-hole muffin tin and bake at 180°C for 18 minutes until springy.',
				fussyEaterTip: 'Leave 3–4 muffins plain without berries if a child is cautious about purple spots.'
			}
		]
	},
	{
		id: 'rec-salmon-rice-bowls',
		slug: 'deconstructed-salmon-rice-bowls',
		visibility: 'public',
		sourceType: 'internal',
		title: 'Deconstructed Salmon & Rice Bowls',
		summary:
			'Flaked mild baked salmon, fluffy basmati rice, sweetcorn, and cool cucumber sticks arranged in separate sections.',
		prepMins: 8,
		cookMins: 15,
		servings: 4,
		placeholderTheme: 'bowl',
		textures: ['soft', 'crunchy', 'separated'],
		servingTemp: 'warm',
		isSeparatedFriendly: true,
		allergens: ['fish'],
		tags: ['dinner', 'deconstructed', 'dairy-free', 'gluten-free', 'nut-free', 'under-25-min'],
		ingredients: [
			{ ingredientSlug: 'salmon-fillet', rawName: 'Salmon fillets', quantity: 4, unit: 'fillets' },
			{ ingredientSlug: 'basmati-rice', rawName: 'Basmati rice', quantity: 260, unit: 'g' },
			{ ingredientSlug: 'sweetcorn', rawName: 'Sweetcorn', quantity: 150, unit: 'g' },
			{ ingredientSlug: 'cucumber', rawName: 'Cucumber sticks', quantity: 1, unit: 'whole' },
			{ ingredientSlug: 'garden-peas', rawName: 'Garden peas', quantity: 120, unit: 'g' }
		],
		steps: [
			{
				instruction: 'Bake salmon fillets brushed with a little olive oil at 190°C for 14 minutes while simmering the basmati rice.'
			},
			{
				instruction: 'Serve flaked salmon, rice, warm sweetcorn, peas, and cold cucumber in separate plate sections.'
			}
		]
	},
	{
		id: 'rec-velvet-squash-pasta',
		slug: 'golden-butternut-velvet-pasta',
		visibility: 'public',
		sourceType: 'internal',
		title: 'Golden Butternut Velvet Pasta',
		summary:
			'Looks just like mild mac-and-cheese but made with silky blended roasted butternut squash and oat milk.',
		prepMins: 10,
		cookMins: 25,
		servings: 4,
		placeholderTheme: 'pasta',
		textures: ['smooth', 'creamy'],
		servingTemp: 'warm',
		isSeparatedFriendly: true,
		allergens: ['gluten'],
		tags: ['dinner', 'smooth', 'dairy-free', 'nut-free', 'hidden-veg'],
		ingredients: [
			{ ingredientSlug: 'pasta', rawName: 'Pasta shapes', quantity: 320, unit: 'g' },
			{ ingredientSlug: 'butternut-squash', rawName: 'Butternut squash', quantity: 450, unit: 'g', prepNote: 'peeled & cubed' },
			{ ingredientSlug: 'oat-milk', rawName: 'Oat milk', quantity: 180, unit: 'ml' },
			{ ingredientSlug: 'olive-oil', rawName: 'Olive oil', quantity: 1, unit: 'tbsp' }
		],
		steps: [
			{
				instruction: 'Steam or roast cubed butternut squash until fork-tender, then blend with oat milk and olive oil until completely glossy.'
			},
			{
				instruction: 'Toss with warm pasta shapes or keep the golden sauce in a dipping pot.'
			}
		]
	},
	{
		id: 'rec-crunchy-chickpea-pitta',
		slug: 'crunchy-roasted-chickpea-dipping-plate',
		visibility: 'public',
		sourceType: 'internal',
		title: 'Crunchy Roasted Chickpea Dipping Plate',
		summary:
			'Snackable crispy chickpeas, red pepper strips, cucumber batons, and warm tortilla triangles.',
		prepMins: 5,
		cookMins: 20,
		servings: 4,
		placeholderTheme: 'crunch',
		textures: ['crunchy', 'dry', 'separated'],
		servingTemp: 'room-temp',
		isSeparatedFriendly: true,
		allergens: ['gluten'],
		tags: ['lunch', 'crunchy', 'deconstructed', 'dairy-free', 'nut-free', 'under-25-min'],
		ingredients: [
			{ ingredientSlug: 'chickpeas', rawName: 'Chickpeas', quantity: 400, unit: 'g', prepNote: 'drained & patted dry' },
			{ ingredientSlug: 'red-bell-pepper', rawName: 'Red bell pepper', quantity: 1, unit: 'large', prepNote: 'sliced into strips' },
			{ ingredientSlug: 'cucumber', rawName: 'Cucumber', quantity: 1, unit: 'whole', prepNote: 'cut into sticks' },
			{ ingredientSlug: 'soft-tortillas', rawName: 'Soft wheat tortillas', quantity: 4, unit: 'pieces', prepNote: 'cut into triangles' },
			{ ingredientSlug: 'olive-oil', rawName: 'Olive oil', quantity: 1, unit: 'tbsp' }
		],
		steps: [
			{
				instruction: 'Toss dried chickpeas in olive oil and roast at 200°C for 20 minutes until dry and crunchy.'
			},
			{
				instruction: 'Serve on a sharing board with red pepper strips, cucumber sticks, and toasted tortilla triangles.'
			}
		]
	},
	{
		id: 'rec-green-monster-pasta',
		slug: 'silky-green-pea-spinach-pasta',
		visibility: 'public',
		sourceType: 'internal',
		title: 'Silky Green Pea & Spinach Pasta',
		summary:
			'Bright green smooth sauce made from sweet garden peas and baby spinach — zero stringy leaves.',
		prepMins: 5,
		cookMins: 12,
		servings: 4,
		placeholderTheme: 'pasta',
		textures: ['smooth', 'soft'],
		servingTemp: 'warm',
		isSeparatedFriendly: true,
		allergens: ['gluten'],
		tags: ['dinner', 'smooth', 'dairy-free', 'nut-free', 'under-25-min', 'hidden-veg'],
		ingredients: [
			{ ingredientSlug: 'pasta', rawName: 'Pasta shapes', quantity: 300, unit: 'g' },
			{ ingredientSlug: 'garden-peas', rawName: 'Garden peas', quantity: 220, unit: 'g' },
			{ ingredientSlug: 'baby-spinach', rawName: 'Baby spinach', quantity: 60, unit: 'g' },
			{ ingredientSlug: 'olive-oil', rawName: 'Olive oil', quantity: 2, unit: 'tbsp' }
		],
		steps: [
			{
				instruction: 'Boil pasta and drop peas and spinach into the boiling water for the final 2 minutes.'
			},
			{
				instruction: 'Scoop out peas and spinach with a splash of pasta water and olive oil, blend until completely smooth, and stir through pasta.'
			}
		]
	},
	{
		id: 'rec-strawberry-berry-parfait',
		slug: 'layered-strawberry-blueberry-oat-pots',
		visibility: 'public',
		sourceType: 'internal',
		title: 'Rainbow Berry & Oat Breakfast Pots',
		summary:
			'Cool, colourful breakfast cups with sweet strawberries, blueberries, and toasted oat crunch.',
		prepMins: 6,
		cookMins: 0,
		servings: 4,
		placeholderTheme: 'sweet',
		textures: ['soft', 'crunchy', 'separated'],
		servingTemp: 'cold',
		isSeparatedFriendly: true,
		allergens: ['dairy'],
		tags: ['lunch', 'deconstructed', 'gluten-free', 'nut-free', 'under-25-min'],
		ingredients: [
			{ ingredientSlug: 'greek-yogurt', rawName: 'Greek yogurt', quantity: 320, unit: 'g' },
			{ ingredientSlug: 'strawberries', rawName: 'Strawberries', quantity: 160, unit: 'g', prepNote: 'hulled & halved' },
			{ ingredientSlug: 'blueberries', rawName: 'Blueberries', quantity: 100, unit: 'g' },
			{ ingredientSlug: 'rolled-oats', rawName: 'Rolled oats', quantity: 80, unit: 'g' }
		],
		steps: [
			{
				instruction: 'Spoon yogurt into bowls or keep berries, oats, and yogurt in separate little dishes for DIY building.'
			}
		]
	},
	{
		id: 'rec-cookbook-cheesy-pinwheels',
		slug: 'cheesy-tomato-puff-pinwheels',
		visibility: 'public',
		sourceType: 'external',
		sourceReference: {
			bookTitle: 'What Mummy Makes',
			author: 'Rebecca Wilson',
			page: 'p. 94'
		},
		title: 'Cheesy Tomato & Sweetcorn Pinwheels',
		summary:
			'Cookbook favourite from What Mummy Makes — flaky, mild pinwheels that freeze brilliantly for lunchboxes.',
		prepMins: 10,
		cookMins: 15,
		servings: 4,
		yieldText: 'Makes 12 pinwheels',
		placeholderTheme: 'bake',
		textures: ['crunchy', 'soft'],
		servingTemp: 'room-temp',
		isSeparatedFriendly: true,
		allergens: ['gluten', 'dairy'],
		tags: ['lunch', 'nut-free', 'under-25-min'],
		ingredients: [
			{ ingredientSlug: 'tomato-passata', rawName: 'Tomato passata', quantity: 120, unit: 'ml' },
			{ ingredientSlug: 'cheddar-cheese', rawName: 'Grated mild cheddar', quantity: 120, unit: 'g' },
			{ ingredientSlug: 'sweetcorn', rawName: 'Sweetcorn', quantity: 100, unit: 'g' }
		],
		steps: []
	},
	{
		id: 'rec-external-salmon-traybake',
		slug: 'easy-honey-free-salmon-veg-traybake',
		visibility: 'public',
		sourceType: 'external',
		sourceUrl: 'https://www.bbcgoodfood.com/recipes/easy-salmon-traybake',
		sourceReference: {
			url: 'https://www.bbcgoodfood.com/recipes/easy-salmon-traybake'
		},
		title: 'Easy Rainbow Salmon & Veg Traybake',
		summary:
			'Saved web bookmark: one-tray baked salmon with sweet red pepper, sweet potato chunks, and broccoli kept neatly apart.',
		prepMins: 10,
		cookMins: 25,
		servings: 4,
		placeholderTheme: 'bake',
		textures: ['soft', 'separated'],
		servingTemp: 'warm',
		isSeparatedFriendly: true,
		allergens: ['fish'],
		tags: ['dinner', 'deconstructed', 'dairy-free', 'gluten-free', 'nut-free'],
		ingredients: [
			{ ingredientSlug: 'salmon-fillet', rawName: 'Salmon fillets', quantity: 4, unit: 'fillets' },
			{ ingredientSlug: 'sweet-potato', rawName: 'Sweet potatoes', quantity: 2, unit: 'medium', prepNote: 'cubed' },
			{ ingredientSlug: 'red-bell-pepper', rawName: 'Red bell pepper', quantity: 1, unit: 'large', prepNote: 'chunked' },
			{ ingredientSlug: 'broccoli', rawName: 'Broccoli florets', quantity: 180, unit: 'g' },
			{ ingredientSlug: 'olive-oil', rawName: 'Olive oil', quantity: 1.5, unit: 'tbsp' }
		],
		steps: []
	}
];

export const DEMO_EATERS = [
	{
		id: 'eater-sam',
		name: 'Sam',
		avatarEmoji: '🦊',
		avatarColor: '#466F6B',
		notes: 'Happy with almost anything',
		preferences: [
			{ kind: 'safe_food' as const, value: 'pasta', ingredientSlug: 'pasta', severity: 'soft' as const }
		]
	},
	{
		id: 'eater-leo',
		name: 'Leo (6)',
		avatarEmoji: '🦖',
		avatarColor: '#456482',
		notes: 'Strict dairy allergy; loves crispy textures & pasta',
		preferences: [
			{ kind: 'allergy' as const, value: 'dairy', ingredientSlug: 'cheddar-cheese', severity: 'hard' as const },
			{ kind: 'safe_food' as const, value: 'pasta', ingredientSlug: 'pasta', severity: 'soft' as const },
			{ kind: 'safe_food' as const, value: 'cornflakes', ingredientSlug: 'cornflakes', severity: 'soft' as const }
		]
	},
	{
		id: 'eater-mia',
		name: 'Mia (4)',
		avatarEmoji: '🐝',
		avatarColor: '#9C5B70',
		notes: 'Prefers foods not touching; no mushrooms or creamy mixed bakes',
		preferences: [
			{ kind: 'dislike' as const, value: 'mushrooms', ingredientSlug: 'mushrooms', severity: 'soft' as const },
			{ kind: 'texture_avoid' as const, value: 'creamy', ingredientSlug: null, severity: 'soft' as const },
			{ kind: 'safe_food' as const, value: 'cucumber', ingredientSlug: 'cucumber', severity: 'soft' as const }
		]
	}
];
