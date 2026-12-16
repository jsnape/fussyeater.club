import { z } from 'zod';
import type { UpsertRecipeInput } from './recipes';

const ingredientRowSchema = z.object({
	rawName: z.string().trim().min(1),
	quantity: z
		.union([z.number(), z.string(), z.null()])
		.transform((val) => {
			if (val === null || val === '') return null;
			const num = Number(val);
			return Number.isFinite(num) && num >= 0 ? num : null;
		}),
	unit: z.string().trim().max(32).default(''),
	prepNote: z.string().trim().max(120).default(''),
	groupName: z.string().trim().max(80).default(''),
	isOptional: z.boolean().default(false)
});

const stepRowSchema = z.object({
	instruction: z.string().trim().min(1),
	fussyEaterTip: z.string().trim().max(300).nullable().optional().default(null)
});

const recipePayloadSchema = z
	.object({
		title: z.string().trim().min(2, 'Please enter a recipe title (at least 2 characters)').max(120),
		summary: z.string().trim().max(400).default(''),
		visibility: z.enum(['household', 'public']).default('household'),
		sourceType: z.enum(['internal', 'external']).default('internal'),
		sourceUrl: z.string().trim().max(500).optional().default(''),
		bookTitle: z.string().trim().max(160).optional().default(''),
		bookAuthor: z.string().trim().max(120).optional().default(''),
		bookPage: z.string().trim().max(32).optional().default(''),
		prepMins: z.coerce.number().int().min(0).max(600).default(10),
		cookMins: z.coerce.number().int().min(0).max(1440).default(20),
		servings: z.coerce.number().int().min(1).max(32).default(4),
		yieldText: z.string().trim().max(80).optional().default(''),
		imageKey: z.string().trim().max(300).optional().default(''),
		placeholderTheme: z
			.enum(['pasta', 'bowl', 'bake', 'crunch', 'soup', 'sweet'])
			.default('bowl'),
		servingTemp: z.enum(['warm', 'cold', 'room-temp']).default('warm'),
		isSeparatedFriendly: z.boolean().default(false),
		textures: z.array(z.string().trim().min(1)).default([]),
		allergens: z.array(z.string().trim().min(1)).default([]),
		tagSlugs: z.array(z.string().trim().min(1)).default([]),
		ingredients: z.array(ingredientRowSchema).default([]),
		steps: z.array(stepRowSchema).default([])
	})
	.superRefine((data, ctx) => {
		if (data.sourceType === 'external') {
			if (!data.sourceUrl && !data.bookTitle) {
				ctx.addIssue({
					code: 'custom',
					path: ['sourceUrl'],
					message: 'Please enter an external recipe URL or a cookbook title.'
				});
			} else if (data.sourceUrl) {
				try {
					const parsed = new URL(data.sourceUrl);
					if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
						ctx.addIssue({
							code: 'custom',
							path: ['sourceUrl'],
							message: 'External recipe URL must start with http:// or https://.'
						});
					}
				} catch {
					ctx.addIssue({
						code: 'custom',
						path: ['sourceUrl'],
						message: 'Please enter a valid URL (e.g. https://example.com/recipe).'
					});
				}
			}
		}
	});

export function parseRecipeFormData(
	formData: FormData
): { ok: true; data: UpsertRecipeInput } | { ok: false; error: string } {
	let ingredientsParsed: unknown = [];
	let stepsParsed: unknown = [];

	try {
		const rawIngs = String(formData.get('ingredientsJson') ?? '[]');
		ingredientsParsed = JSON.parse(rawIngs);
	} catch {
		return { ok: false, error: 'Could not read ingredients list.' };
	}

	try {
		const rawSteps = String(formData.get('stepsJson') ?? '[]');
		stepsParsed = JSON.parse(rawSteps);
	} catch {
		return { ok: false, error: 'Could not read method steps.' };
	}

	const raw = {
		title: String(formData.get('title') ?? ''),
		summary: String(formData.get('summary') ?? ''),
		visibility: String(formData.get('visibility') ?? 'household'),
		sourceType: String(formData.get('sourceType') ?? 'internal'),
		sourceUrl: String(formData.get('sourceUrl') ?? ''),
		bookTitle: String(formData.get('bookTitle') ?? ''),
		bookAuthor: String(formData.get('bookAuthor') ?? ''),
		bookPage: String(formData.get('bookPage') ?? ''),
		prepMins: formData.get('prepMins') ?? 10,
		cookMins: formData.get('cookMins') ?? 20,
		servings: formData.get('servings') ?? 4,
		yieldText: String(formData.get('yieldText') ?? ''),
		imageKey: String(formData.get('imageKey') ?? ''),
		placeholderTheme: String(formData.get('placeholderTheme') ?? 'bowl'),
		servingTemp: String(formData.get('servingTemp') ?? 'warm'),
		isSeparatedFriendly: formData.get('isSeparatedFriendly') === 'on',
		textures: formData.getAll('textures').map(String),
		allergens: formData.getAll('allergens').map(String),
		tagSlugs: formData.getAll('tagSlugs').map(String),
		ingredients: Array.isArray(ingredientsParsed)
			? ingredientsParsed.filter(
					(i): i is Record<string, unknown> =>
						Boolean(i && typeof i === 'object' && String((i as Record<string, unknown>).rawName ?? '').trim())
				)
			: [],
		steps: Array.isArray(stepsParsed)
			? stepsParsed.filter(
					(s): s is Record<string, unknown> =>
						Boolean(s && typeof s === 'object' && String((s as Record<string, unknown>).instruction ?? '').trim())
				)
			: []
	};

	const parsed = recipePayloadSchema.safeParse(raw);
	if (!parsed.success) {
		return {
			ok: false,
			error: parsed.error.issues[0]?.message ?? 'Please check the recipe form fields.'
		};
	}

	const validImageKey =
		parsed.data.imageKey && parsed.data.imageKey.startsWith('recipes/')
			? parsed.data.imageKey
			: null;

	const hasSourceRef = Boolean(
		parsed.data.sourceType === 'external' &&
			(parsed.data.sourceUrl || parsed.data.bookTitle || parsed.data.bookAuthor || parsed.data.bookPage)
	);
	const sourceReference = hasSourceRef
		? {
				...(parsed.data.sourceUrl ? { url: parsed.data.sourceUrl } : {}),
				...(parsed.data.bookTitle ? { bookTitle: parsed.data.bookTitle } : {}),
				...(parsed.data.bookAuthor ? { author: parsed.data.bookAuthor } : {}),
				...(parsed.data.bookPage ? { page: parsed.data.bookPage } : {})
			}
		: null;

	return {
		ok: true,
		data: {
			title: parsed.data.title,
			summary: parsed.data.summary,
			visibility: parsed.data.visibility,
			sourceType: parsed.data.sourceType,
			sourceUrl: parsed.data.sourceType === 'external' && parsed.data.sourceUrl ? parsed.data.sourceUrl : null,
			sourceReference,
			prepMins: parsed.data.prepMins,
			cookMins: parsed.data.cookMins,
			servings: parsed.data.servings,
			yieldText: parsed.data.yieldText,
			imageKey: validImageKey,
			placeholderTheme: parsed.data.placeholderTheme,
			servingTemp: parsed.data.servingTemp,
			isSeparatedFriendly: parsed.data.isSeparatedFriendly,
			textures: parsed.data.textures,
			allergens: parsed.data.allergens,
			tagSlugs: parsed.data.tagSlugs,
			ingredients: parsed.data.ingredients,
			steps: parsed.data.steps
		}
	};
}
