import { describe, it, expect, vi, afterEach } from 'vitest';
import {
	extractRecipeFromHtml,
	fetchAndExtractRecipe,
	parseIngredientLine,
	parseIsoDurationMinutes,
	parseServings,
	validateExternalRecipeUrl
} from './recipe-extractor';

describe('schema.org/Recipe JSON-LD extractor', () => {
	it('parses ISO-8601 durations cleanly', () => {
		expect(parseIsoDurationMinutes('PT15M')).toBe(15);
		expect(parseIsoDurationMinutes('PT1H20M')).toBe(80);
		expect(parseIsoDurationMinutes('P1DT2H')).toBe(1560);
		expect(parseIsoDurationMinutes('invalid')).toBeNull();
	});

	it('parses fractions, units, prep notes, and optional flags from ingredient lines', () => {
		expect(parseIngredientLine('1 1/2 cups plain flour, sifted')).toEqual({
			rawName: 'plain flour',
			quantity: '1.5',
			unit: 'cups',
			prepNote: 'sifted',
			isOptional: false
		});

		expect(parseIngredientLine('400g lean beef mince')).toEqual({
			rawName: 'lean beef mince',
			quantity: '400',
			unit: 'g',
			prepNote: '',
			isOptional: false
		});

		expect(parseIngredientLine('½ tsp mild paprika (optional)')).toEqual({
			rawName: 'mild paprika',
			quantity: '0.5',
			unit: 'tsp',
			prepNote: '',
			isOptional: true
		});
	});

	it('extracts structured Recipe from @graph JSON-LD with HowToSection steps', () => {
		const html = `
			<html>
				<head>
					<script type="application/ld+json">
					{
						"@context": "https://schema.org",
						"@graph": [
							{ "@type": "WebPage", "name": "Blog" },
							{
								"@type": ["Recipe"],
								"name": "Creamy Butternut Squash Pasta",
								"description": "Silky orange sauce kids love &amp; zero chunks.",
								"prepTime": "PT10M",
								"cookTime": "PT25M",
								"recipeYield": "4 servings",
								"recipeIngredient": [
									"300g pasta shapes",
									"1 medium butternut squash, peeled and cubed"
								],
								"recipeInstructions": [
									{
										"@type": "HowToSection",
										"name": "Sauce",
										"itemListElement": [
											{ "@type": "HowToStep", "text": "Roast squash until tender." },
											{ "@type": "HowToStep", "text": "Blend until completely smooth." }
										]
									}
								]
							}
						]
					}
					</script>
				</head>
				<body></body>
			</html>
		`;

		const res = extractRecipeFromHtml(html, 'https://example.com/squash-pasta');
		expect(res).not.toBeNull();
		expect(res?.title).toBe('Creamy Butternut Squash Pasta');
		expect(res?.summary).toBe('Silky orange sauce kids love & zero chunks.');
		expect(res?.prepMins).toBe(10);
		expect(res?.cookMins).toBe(25);
		expect(res?.servings).toBe(4);
		expect(res?.ingredients).toHaveLength(2);
		expect(res?.ingredients[0]).toMatchObject({ quantity: '300', unit: 'g', rawName: 'pasta shapes' });
		expect(res?.ingredients[1]).toMatchObject({
			quantity: '1',
			unit: 'medium',
			rawName: 'butternut squash',
			prepNote: 'peeled and cubed'
		});
		expect(res?.steps.map((s) => s.instruction)).toEqual([
			'Roast squash until tender.',
			'Blend until completely smooth.'
		]);
	});

	it('blocks private/local SSRF URLs and allows public HTTPS URLs', () => {
		expect(validateExternalRecipeUrl('http://localhost:5173/test').ok).toBe(false);
		expect(validateExternalRecipeUrl('http://127.0.0.1/admin').ok).toBe(false);
		expect(validateExternalRecipeUrl('http://192.168.1.10/secret').ok).toBe(false);
		expect(validateExternalRecipeUrl('ftp://example.com/file').ok).toBe(false);
		expect(validateExternalRecipeUrl('not-a-url').ok).toBe(false);
		expect(validateExternalRecipeUrl('https://www.bbcgoodfood.com/recipes/pasta').ok).toBe(true);
	});

	it('covers numeric durations, servings formats, mixed unicode fractions, and OG fallback', () => {
		expect(parseIsoDurationMinutes(25)).toBe(25);
		expect(parseIsoDurationMinutes(null)).toBeNull();
		expect(parseIsoDurationMinutes('PT0M')).toBeNull();

		expect(parseServings(6)).toBe(6);
		expect(parseServings(['Makes 8 servings'])).toBe(8);
		expect(parseServings('none')).toBeNull();

		expect(parseIngredientLine('1 ½ cups oats')).toMatchObject({ quantity: '1.5', unit: 'cups', rawName: 'oats' });
		expect(parseIngredientLine('3/4 tsp salt')).toMatchObject({ quantity: '0.75', unit: 'tsp', rawName: 'salt' });
		expect(parseIngredientLine('Salt to taste')).toMatchObject({ quantity: '', unit: '', rawName: 'Salt to taste' });

		// Malformed JSON-LD falls back to OpenGraph metadata
		const ogHtml = `
			<html><head>
				<script type="application/ld+json">{broken json</script>
				<meta property="og:title" content="Simple Pasta &amp; Sauce" />
				<meta name="description" content="Quick meal" />
			</head></html>
		`;
		const ogRes = extractRecipeFromHtml(ogHtml, 'https://example.com/og');
		expect(ogRes?.title).toBe('Simple Pasta & Sauce');
		expect(ogRes?.summary).toBe('Quick meal');
		expect(ogRes?.ingredients).toEqual([]);

		// String Recipe type + totalTime fallback + plain string steps
		const strHtml = `
			<script type="application/ld+json">
			{"@type":"https://schema.org/Recipe","name":"Toast","totalTime":"PT10M","recipeInstructions":"Toast bread."}
			</script>
		`;
		const strRes = extractRecipeFromHtml(strHtml, 'https://example.com/toast');
		expect(strRes?.cookMins).toBe(10);
		expect(strRes?.steps[0].instruction).toBe('Toast bread.');

		// Empty HTML returns null
		expect(extractRecipeFromHtml('<html><body></body></html>', 'https://example.com/empty')).toBeNull();
	});

	describe('fetchAndExtractRecipe', () => {
		const originalFetch = globalThis.fetch;

		afterEach(() => {
			globalThis.fetch = originalFetch;
			vi.restoreAllMocks();
		});

		it('handles structured success, non-200 status, non-HTML, empty metadata, abort, and network error', async () => {
			const invalid = await fetchAndExtractRecipe('http://127.0.0.1/nope');
			expect(invalid.ok).toBe(false);

			globalThis.fetch = vi.fn().mockResolvedValueOnce(
				new Response(
					'<script type="application/ld+json">{"@type":"Recipe","name":"Pancakes","recipeIngredient":["2 eggs"]}</script>',
					{ status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } }
				)
			);
			const ok = await fetchAndExtractRecipe('https://example.com/pancakes');
			expect(ok.ok).toBe(true);
			if (ok.ok) {
				expect(ok.structured).toBe(true);
				expect(ok.recipe.title).toBe('Pancakes');
			}

			globalThis.fetch = vi.fn().mockResolvedValueOnce(new Response('Not found', { status: 404 }));
			expect((await fetchAndExtractRecipe('https://example.com/404')).ok).toBe(false);

			globalThis.fetch = vi.fn().mockResolvedValueOnce(
				new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } })
			);
			expect((await fetchAndExtractRecipe('https://example.com/json')).ok).toBe(false);

			globalThis.fetch = vi.fn().mockResolvedValueOnce(
				new Response('<html><body>no title</body></html>', {
					status: 200,
					headers: { 'content-type': 'text/html' }
				})
			);
			expect((await fetchAndExtractRecipe('https://example.com/empty')).ok).toBe(false);

			const abortErr = new Error('aborted');
			abortErr.name = 'AbortError';
			globalThis.fetch = vi.fn().mockRejectedValueOnce(abortErr);
			expect((await fetchAndExtractRecipe('https://example.com/slow')).ok).toBe(false);

			globalThis.fetch = vi.fn().mockRejectedValueOnce(new Error('offline'));
			expect((await fetchAndExtractRecipe('https://example.com/offline')).ok).toBe(false);
		});
	});
});
