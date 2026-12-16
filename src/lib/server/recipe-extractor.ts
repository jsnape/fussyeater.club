export interface ExtractedIngredient {
	rawName: string;
	quantity: string;
	unit: string;
	prepNote: string;
	isOptional: boolean;
}

export interface ExtractedStep {
	instruction: string;
	fussyEaterTip: string;
}

export interface ExtractedRecipeData {
	title: string;
	summary: string;
	prepMins: number | null;
	cookMins: number | null;
	servings: number | null;
	sourceUrl: string;
	ingredients: ExtractedIngredient[];
	steps: ExtractedStep[];
}

const KNOWN_UNITS = new Set([
	'g',
	'gram',
	'grams',
	'kg',
	'kilogram',
	'kilograms',
	'mg',
	'oz',
	'ounce',
	'ounces',
	'lb',
	'lbs',
	'pound',
	'pounds',
	'ml',
	'millilitre',
	'millilitres',
	'milliliter',
	'milliliters',
	'l',
	'litre',
	'litres',
	'liter',
	'liters',
	'tsp',
	'teaspoon',
	'teaspoons',
	'tbsp',
	'tablespoon',
	'tablespoons',
	'cup',
	'cups',
	'pint',
	'pints',
	'clove',
	'cloves',
	'slice',
	'slices',
	'piece',
	'pieces',
	'can',
	'cans',
	'tin',
	'tins',
	'pack',
	'packet',
	'bunch',
	'handful',
	'pinch',
	'sprig',
	'sprigs',
	'medium',
	'large',
	'small',
	'whole'
]);

const UNICODE_FRACTIONS: Record<string, number> = {
	'¼': 0.25,
	'½': 0.5,
	'¾': 0.75,
	'⅓': 1 / 3,
	'⅔': 2 / 3,
	'⅛': 0.125,
	'⅜': 0.375,
	'⅝': 0.625,
	'⅞': 0.875
};

export function decodeHtmlEntities(input: string): string {
	return input
		.replace(/&amp;/g, '&')
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&#39;|&apos;/g, "'")
		.replace(/&nbsp;/g, ' ')
		.replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
		.replace(/\s+/g, ' ')
		.trim();
}

export function stripHtmlTags(input: string): string {
	return decodeHtmlEntities(input.replace(/<[^>]+>/g, ' '));
}

export function parseIsoDurationMinutes(value: unknown): number | null {
	if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
		return Math.round(value);
	}
	if (typeof value !== 'string') return null;

	const match = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/i.exec(value.trim());
	if (!match) return null;

	const days = Number(match[1] ?? 0);
	const hours = Number(match[2] ?? 0);
	const mins = Number(match[3] ?? 0);
	const secs = Number(match[4] ?? 0);
	const total = days * 1440 + hours * 60 + mins + Math.round(secs / 60);
	return total > 0 ? total : null;
}

export function parseServings(value: unknown): number | null {
	if (typeof value === 'number' && Number.isFinite(value) && value >= 1) {
		return Math.min(32, Math.round(value));
	}
	const str = Array.isArray(value) ? String(value[0] ?? '') : typeof value === 'string' ? value : '';
	const match = /\d+/.exec(str);
	if (!match) return null;
	const n = Number(match[0]);
	return Number.isFinite(n) && n >= 1 ? Math.min(32, n) : null;
}

function parseLeadingNumber(str: string): { value: number; rest: string } | null {
	const trimmed = str.trim();

	// Mixed unicode fraction e.g. "1 ½" or "1½"
	const mixedUni = /^(\d+)\s*([¼½¾⅓⅔⅛⅜⅝⅞])(?:\s+|$)(.*)$/.exec(trimmed);
	if (mixedUni) {
		return {
			value: Number(mixedUni[1]) + (UNICODE_FRACTIONS[mixedUni[2]] ?? 0),
			rest: mixedUni[3].trim()
		};
	}

	// Standalone unicode fraction e.g. "½"
	const uni = /^([¼½¾⅓⅔⅛⅜⅝⅞])(?:\s+|$)(.*)$/.exec(trimmed);
	if (uni) {
		return {
			value: UNICODE_FRACTIONS[uni[1]] ?? 0,
			rest: uni[2].trim()
		};
	}

	// Mixed ASCII fraction e.g. "1 1/2"
	const mixedFrac = /^(\d+)\s+(\d+)\/(\d+)(?:\s+|$)(.*)$/.exec(trimmed);
	if (mixedFrac && Number(mixedFrac[3]) > 0) {
		return {
			value: Number(mixedFrac[1]) + Number(mixedFrac[2]) / Number(mixedFrac[3]),
			rest: mixedFrac[4].trim()
		};
	}

	// Simple ASCII fraction e.g. "1/2"
	const frac = /^(\d+)\/(\d+)(?:\s+|$)(.*)$/.exec(trimmed);
	if (frac && Number(frac[2]) > 0) {
		return {
			value: Number(frac[1]) / Number(frac[2]),
			rest: frac[3].trim()
		};
	}

	// Standard decimal/integer, optionally attached to unit e.g. "400g" or "2.5 cups"
	const num = /^(\d+(?:\.\d+)?)\s*(.*)$/.exec(trimmed);
	if (num) {
		return {
			value: Number(num[1]),
			rest: num[2].trim()
		};
	}

	return null;
}

export function parseIngredientLine(rawLine: string): ExtractedIngredient {
	const cleaned = stripHtmlTags(rawLine);
	const isOptional = /\(optional\)|\boptional\b/i.test(cleaned);
	const withoutOptional = cleaned.replace(/\(?\boptional\b\)?/gi, '').trim();

	let quantity = '';
	let unit = '';
	let remainder = withoutOptional;

	const parsedNum = parseLeadingNumber(remainder);
	if (parsedNum && Number.isFinite(parsedNum.value)) {
		quantity = String(Number(parsedNum.value.toFixed(2)));
		remainder = parsedNum.rest;

		const tokenMatch = /^([a-zA-Z]+)\.?(?:\s+|$)(.*)$/.exec(remainder);
		if (tokenMatch && KNOWN_UNITS.has(tokenMatch[1].toLowerCase())) {
			unit = tokenMatch[1].toLowerCase();
			remainder = tokenMatch[2].trim();
		}
	}

	// Split prep notes after comma e.g. "carrots, peeled and diced"
	let rawName = remainder;
	let prepNote = '';
	const commaIdx = remainder.indexOf(',');
	if (commaIdx > 0) {
		rawName = remainder.slice(0, commaIdx).trim();
		prepNote = remainder.slice(commaIdx + 1).trim();
	}

	return {
		rawName: rawName || cleaned,
		quantity,
		unit,
		prepNote,
		isOptional
	};
}

function isRecipeNode(node: unknown): node is Record<string, unknown> {
	if (!node || typeof node !== 'object') return false;
	const type = (node as Record<string, unknown>)['@type'];
	if (typeof type === 'string') {
		return type.toLowerCase() === 'recipe' || type.toLowerCase().endsWith('/recipe');
	}
	if (Array.isArray(type)) {
		return type.some(
			(t) => typeof t === 'string' && (t.toLowerCase() === 'recipe' || t.toLowerCase().endsWith('/recipe'))
		);
	}
	return false;
}

function findRecipeJsonLd(node: unknown): Record<string, unknown> | null {
	if (!node) return null;
	if (Array.isArray(node)) {
		for (const item of node) {
			const found = findRecipeJsonLd(item);
			if (found) return found;
		}
		return null;
	}
	if (typeof node === 'object') {
		if (isRecipeNode(node)) return node;
		const record = node as Record<string, unknown>;
		if (Array.isArray(record['@graph'])) {
			const found = findRecipeJsonLd(record['@graph']);
			if (found) return found;
		}
	}
	return null;
}

function extractSteps(rawInstructions: unknown): ExtractedStep[] {
	const steps: ExtractedStep[] = [];

	function visit(node: unknown) {
		if (!node) return;
		if (typeof node === 'string') {
			const text = stripHtmlTags(node);
			if (text) steps.push({ instruction: text, fussyEaterTip: '' });
			return;
		}
		if (Array.isArray(node)) {
			for (const item of node) visit(item);
			return;
		}
		if (typeof node === 'object') {
			const rec = node as Record<string, unknown>;
			if (Array.isArray(rec.itemListElement)) {
				visit(rec.itemListElement);
				return;
			}
			const text = typeof rec.text === 'string' ? rec.text : typeof rec.name === 'string' ? rec.name : '';
			const cleaned = stripHtmlTags(text);
			if (cleaned) {
				steps.push({ instruction: cleaned, fussyEaterTip: '' });
			}
		}
	}

	visit(rawInstructions);
	return steps;
}

export function extractRecipeFromHtml(html: string, sourceUrl: string): ExtractedRecipeData | null {
	const scriptRegex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
	let recipeNode: Record<string, unknown> | null = null;

	for (const match of html.matchAll(scriptRegex)) {
		const rawJson = match[1]?.trim();
		if (!rawJson) continue;
		try {
			const parsed = JSON.parse(rawJson);
			const found = findRecipeJsonLd(parsed);
			if (found) {
				recipeNode = found;
				break;
			}
		} catch {
			// Ignore malformed script blocks and continue scanning
		}
	}

	if (recipeNode) {
		const title = stripHtmlTags(String(recipeNode.name ?? '')).slice(0, 120);
		const summary = stripHtmlTags(String(recipeNode.description ?? '')).slice(0, 400);
		const prepMins = parseIsoDurationMinutes(recipeNode.prepTime);
		let cookMins = parseIsoDurationMinutes(recipeNode.cookTime);
		if (cookMins === null && prepMins === null) {
			cookMins = parseIsoDurationMinutes(recipeNode.totalTime);
		}
		const servings = parseServings(recipeNode.recipeYield);

		const rawIngredients = Array.isArray(recipeNode.recipeIngredient)
			? recipeNode.recipeIngredient.filter((i): i is string => typeof i === 'string')
			: [];
		const ingredients = rawIngredients.map(parseIngredientLine).filter((i) => i.rawName.length > 0);
		const steps = extractSteps(recipeNode.recipeInstructions);

		if (title) {
			return {
				title,
				summary,
				prepMins,
				cookMins,
				servings,
				sourceUrl,
				ingredients,
				steps
			};
		}
	}

	// Fallback: OpenGraph / <title> metadata so bookmarking still prefills cleanly
	const ogTitle =
		/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i.exec(html)?.[1] ??
		/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ??
		'';
	const ogDesc =
		/<meta[^>]+(?:property=["']og:description["']|name=["']description["'])[^>]+content=["']([^"']+)["']/i.exec(
			html
		)?.[1] ?? '';

	const fallbackTitle = stripHtmlTags(ogTitle).slice(0, 120);
	if (!fallbackTitle) return null;

	return {
		title: fallbackTitle,
		summary: stripHtmlTags(ogDesc).slice(0, 400),
		prepMins: null,
		cookMins: null,
		servings: null,
		sourceUrl,
		ingredients: [],
		steps: []
	};
}

export function validateExternalRecipeUrl(rawUrl: string): { ok: true; url: URL } | { ok: false; error: string } {
	let parsed: URL;
	try {
		parsed = new URL(rawUrl.trim());
	} catch {
		return { ok: false, error: 'Please enter a valid recipe URL (e.g. https://example.com/recipe).' };
	}

	if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
		return { ok: false, error: 'Only http:// and https:// recipe URLs are supported.' };
	}

	const host = parsed.hostname.toLowerCase();
	if (
		host === 'localhost' ||
		host.endsWith('.local') ||
		host.endsWith('.internal') ||
		host === '0.0.0.0' ||
		host === '::1' ||
		host.startsWith('[::') ||
		/^127\./.test(host) ||
		/^10\./.test(host) ||
		/^192\.168\./.test(host) ||
		/^169\.254\./.test(host) ||
		/^172\.(1[6-9]|2\d|3[01])\./.test(host)
	) {
		return { ok: false, error: 'Private or local network URLs cannot be imported.' };
	}

	return { ok: true, url: parsed };
}

export async function fetchAndExtractRecipe(
	rawUrl: string
): Promise<{ ok: true; recipe: ExtractedRecipeData; structured: boolean } | { ok: false; error: string }> {
	const validated = validateExternalRecipeUrl(rawUrl);
	if (!validated.ok) return validated;

	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), 8000);

	try {
		const response = await fetch(validated.url.toString(), {
			method: 'GET',
			redirect: 'follow',
			signal: controller.signal,
			headers: {
				Accept: 'text/html,application/xhtml+xml',
				'User-Agent': 'FussyEaterClub/1.0 (+https://fussyeater.club)'
			}
		});

		if (!response.ok) {
			return {
				ok: false,
				error: `That site returned HTTP ${response.status}. You can still save the link and enter details manually.`
			};
		}

		const contentType = response.headers.get('content-type') ?? '';
		if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
			return { ok: false, error: 'That URL did not return an HTML recipe page.' };
		}

		const html = (await response.text()).slice(0, 2_000_000);
		const extracted = extractRecipeFromHtml(html, validated.url.toString());
		if (!extracted) {
			return {
				ok: false,
				error: 'No recipe metadata was found on that page. You can still paste the details manually.'
			};
		}

		return {
			ok: true,
			recipe: extracted,
			structured: extracted.ingredients.length > 0 || extracted.steps.length > 0
		};
	} catch (err) {
		if (err instanceof Error && err.name === 'AbortError') {
			return { ok: false, error: 'Timed out waiting for that site. Please try again or enter manually.' };
		}
		return {
			ok: false,
			error: 'Could not reach that site right now. You can still save the URL and fill in the fields manually.'
		};
	} finally {
		clearTimeout(timer);
	}
}
