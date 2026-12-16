<script lang="ts">
	import { enhance } from '$app/forms';
	import { compressRecipeImage } from '#lib/client/image-compress';
	import RecipePlaceholderArt from './RecipePlaceholderArt.svelte';
	import { STANDARD_ALLERGEN_OPTIONS, normalizeAllergen } from '#lib/domain/allergens';
	import type { RecipePlaceholderTheme, RecipeSourceReference, ServingTemp } from '#lib/server/recipes';
	import { Plus, Trash2, Upload, X, ExternalLink, FileText, Download, BookOpen } from '@lucide/svelte';

	interface IngredientDraft {
		rawName: string;
		quantity: string | number | null;
		unit: string;
		prepNote: string;
		groupName?: string;
		isOptional: boolean;
	}

	interface StepDraft {
		instruction: string;
		fussyEaterTip: string;
	}

	interface Props {
		submitLabel: string;
		cancelHref: string;
		error?: string | null;
		canonicalIngredients: Array<{ id: string; name: string }>;
		allTags: Array<{ id: string; slug: string; label: string }>;
		initial?: {
			title: string;
			summary: string;
			visibility: 'household' | 'public';
			sourceType: 'internal' | 'external';
			sourceUrl: string;
			sourceReference?: RecipeSourceReference | null;
			prepMins: number;
			cookMins: number;
			servings: number;
			yieldText?: string;
			imageKey: string;
			placeholderTheme: RecipePlaceholderTheme;
			servingTemp: ServingTemp;
			isSeparatedFriendly: boolean;
			textures: string[];
			allergens: string[];
			tagSlugs: string[];
			ingredients: IngredientDraft[];
			steps: StepDraft[];
		};
	}

	let { submitLabel, cancelHref, error = null, canonicalIngredients, allTags, initial }: Props =
		$props();

	let title = $state('');
	let summary = $state('');
	let visibility = $state<'household' | 'public'>('household');
	let sourceType = $state<'internal' | 'external'>('internal');
	let sourceUrl = $state('');
	let bookTitle = $state('');
	let bookAuthor = $state('');
	let bookPage = $state('');
	let prepMins = $state(10);
	let cookMins = $state(20);
	let servings = $state(4);
	let yieldText = $state('');
	let imageKey = $state('');
	let placeholderTheme = $state<RecipePlaceholderTheme>('bowl');
	let servingTemp = $state<ServingTemp>('warm');
	let isSeparatedFriendly = $state(false);
	let selectedTextures = $state<string[]>([]);
	let selectedAllergens = $state<string[]>([]);
	let selectedTags = $state<string[]>([]);
	let ingredientRows = $state<IngredientDraft[]>([
		{ rawName: '', quantity: '', unit: '', prepNote: '', groupName: '', isOptional: false }
	]);
	let stepRows = $state<StepDraft[]>([{ instruction: '', fussyEaterTip: '' }]);

	let initialized = $state(false);
	$effect(() => {
		if (!initialized && initial) {
			initialized = true;
			title = initial.title;
			summary = initial.summary;
			visibility = initial.visibility;
			sourceType = initial.sourceType;
			sourceUrl = initial.sourceUrl || initial.sourceReference?.url || '';
			bookTitle = initial.sourceReference?.bookTitle ?? '';
			bookAuthor = initial.sourceReference?.author ?? '';
			bookPage = initial.sourceReference?.page ?? '';
			prepMins = initial.prepMins;
			cookMins = initial.cookMins;
			servings = initial.servings;
			yieldText = initial.yieldText ?? '';
			imageKey = initial.imageKey;
			placeholderTheme = initial.placeholderTheme;
			servingTemp = initial.servingTemp;
			isSeparatedFriendly = initial.isSeparatedFriendly;
			selectedTextures = [...initial.textures];
			selectedAllergens = [...initial.allergens];
			selectedTags = [...initial.tagSlugs];
			ingredientRows =
				initial.ingredients.length > 0
					? initial.ingredients.map((i) => ({ ...i, groupName: i.groupName ?? '' }))
					: [{ rawName: '', quantity: '', unit: '', prepNote: '', groupName: '', isOptional: false }];
			stepRows =
				initial.steps.length > 0
					? initial.steps.map((s) => ({ ...s }))
					: [{ instruction: '', fussyEaterTip: '' }];
		}
	});

	let uploading = $state(false);
	let uploadError = $state<string | null>(null);
	let submitting = $state(false);

	let importUrl = $state('');
	let extracting = $state(false);
	let extractError = $state<string | null>(null);
	let extractNotice = $state<string | null>(null);

	async function runUrlExtract(targetUrl: string, keepAsExternal: boolean) {
		const trimmed = targetUrl.trim();
		if (!trimmed) {
			extractError = 'Paste a recipe URL first.';
			return;
		}
		extracting = true;
		extractError = null;
		extractNotice = null;

		try {
			const res = await fetch('/api/recipes/extract', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ url: trimmed })
			});
			const payload = (await res.json()) as {
				ok?: boolean;
				structured?: boolean;
				error?: string;
				recipe?: {
					title: string;
					summary: string;
					prepMins: number | null;
					cookMins: number | null;
					servings: number | null;
					sourceUrl: string;
					ingredients: IngredientDraft[];
					steps: StepDraft[];
				};
			};

			if (!res.ok || !payload.ok || !payload.recipe) {
				extractError = payload.error || 'Could not extract recipe details from that URL.';
				return;
			}

			const r = payload.recipe;
			if (r.title) title = r.title;
			if (r.summary) summary = r.summary;
			if (r.prepMins !== null) prepMins = r.prepMins;
			if (r.cookMins !== null) cookMins = r.cookMins;
			if (r.servings !== null) servings = r.servings;
			if (keepAsExternal) {
				sourceUrl = r.sourceUrl;
			}
			if (r.ingredients.length > 0) {
				ingredientRows = r.ingredients.map((i) => ({ ...i }));
			}
			if (!keepAsExternal && r.steps.length > 0) {
				stepRows = r.steps.map((s) => ({ ...s }));
			}

			extractNotice = payload.structured
				? `Imported "${r.title}" (${r.ingredients.length} ingredients${!keepAsExternal && r.steps.length > 0 ? `, ${r.steps.length} steps` : ''}). Review and add your fussy-eater tweaks below.`
				: `Imported title & summary from "${r.title}". That page had no structured recipe schema, so add ingredients below.`;
		} catch {
			extractError = 'Network error while fetching that recipe URL.';
		} finally {
			extracting = false;
		}
	}

	const TEXTURES = ['smooth', 'crunchy', 'soft', 'creamy', 'dry', 'separated'];
	const ALLERGENS = STANDARD_ALLERGEN_OPTIONS;
	const ART_THEMES: Array<{ id: RecipePlaceholderTheme; label: string }> = [
		{ id: 'pasta', label: 'Pasta' },
		{ id: 'bowl', label: 'Separated Bowl' },
		{ id: 'crunch', label: 'Crispy Dippers' },
		{ id: 'bake', label: 'Oven Bake' },
		{ id: 'soup', label: 'Smooth Soup' },
		{ id: 'sweet', label: 'Pancakes / Sweet' }
	];

	function toggleIn(list: string[], val: string): string[] {
		return list.includes(val) ? list.filter((x) => x !== val) : [...list, val];
	}

	function addIngredientRow() {
		const lastGroup = ingredientRows[ingredientRows.length - 1]?.groupName ?? '';
		ingredientRows = [
			...ingredientRows,
			{ rawName: '', quantity: '', unit: '', prepNote: '', groupName: lastGroup, isOptional: false }
		];
	}

	function removeIngredientRow(idx: number) {
		if (ingredientRows.length === 1) {
			ingredientRows = [{ rawName: '', quantity: '', unit: '', prepNote: '', groupName: '', isOptional: false }];
			return;
		}
		ingredientRows = ingredientRows.filter((_, i) => i !== idx);
	}

	function addStepRow() {
		stepRows = [...stepRows, { instruction: '', fussyEaterTip: '' }];
	}

	function removeStepRow(idx: number) {
		if (stepRows.length === 1) {
			stepRows = [{ instruction: '', fussyEaterTip: '' }];
			return;
		}
		stepRows = stepRows.filter((_, i) => i !== idx);
	}

	async function handlePhotoUpload(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const rawFile = input.files?.[0];
		if (!rawFile) return;

		uploading = true;
		uploadError = null;

		try {
			const compressed = await compressRecipeImage(rawFile);
			const fd = new FormData();
			fd.append('file', compressed);

			const res = await fetch('/api/media/upload', {
				method: 'POST',
				body: fd
			});

			if (!res.ok) {
				const errBody = (await res.json().catch(() => ({ message: 'Upload failed' }))) as {
					message?: string;
				};
				throw new Error(errBody.message || 'Could not upload image.');
			}

			const payload = (await res.json()) as { key: string; url: string };
			imageKey = payload.key;
		} catch (err) {
			uploadError = err instanceof Error ? err.message : 'Image upload failed.';
		} finally {
			uploading = false;
			input.value = '';
		}
	}

	const ingredientsJson = $derived(
		JSON.stringify(
			ingredientRows
				.filter((r) => r.rawName.trim())
				.map((r) => {
					const rawQty = String(r.quantity ?? '').trim();
					return {
						rawName: r.rawName.trim(),
						quantity: rawQty === '' ? null : Number(rawQty),
						unit: r.unit.trim(),
						prepNote: r.prepNote.trim(),
						groupName: (r.groupName ?? '').trim(),
						isOptional: r.isOptional
					};
				})
		)
	);

	const stepsJson = $derived(
		JSON.stringify(
			stepRows
				.filter((s) => s.instruction.trim())
				.map((s) => ({
					instruction: s.instruction.trim(),
					fussyEaterTip: s.fussyEaterTip.trim() || null
				}))
		)
	);
</script>

{#if error}
	<div
		class="mb-6 border px-4 py-3 text-sm font-medium"
		style="background-color: var(--fe-allergy-bg); border-color: var(--fe-allergy-border); color: var(--fe-allergy-fg); border-radius: var(--fe-radius-card);"
		role="alert"
	>
		{error}
	</div>
{/if}

<form
	method="POST"
	use:enhance={() => {
		submitting = true;
		return async ({ update }) => {
			submitting = false;
			await update();
		};
	}}
	class="space-y-8"
>
	<input type="hidden" name="sourceType" value={sourceType} />
	<input type="hidden" name="imageKey" value={imageKey} />
	<input type="hidden" name="ingredientsJson" value={ingredientsJson} />
	<input type="hidden" name="stepsJson" value={stepsJson} />

	<!-- 1. RECIPE TYPE & BASICS -->
	<section class="fe-surface space-y-5 p-6">
		<div class="flex flex-wrap items-center justify-between gap-3 border-b pb-4" style="border-color: var(--fe-border);">
			<h2 class="fe-display text-lg font-bold">1. Basic details</h2>
			<div class="flex gap-2">
				<button
					type="button"
					onclick={() => (sourceType = 'internal')}
					class="inline-flex cursor-pointer items-center gap-1.5 border px-3 py-1.5 text-xs font-semibold"
					style="border-radius: var(--fe-radius-btn); {sourceType === 'internal'
						? 'background-color: var(--fe-primary); color: var(--fe-primary-fg); border-color: var(--fe-primary);'
						: 'background-color: var(--fe-bg); color: var(--fe-ink); border-color: var(--fe-border);'}"
				>
					<FileText class="h-3.5 w-3.5" />
					Full recipe
				</button>
				<button
					type="button"
					onclick={() => (sourceType = 'external')}
					class="inline-flex cursor-pointer items-center gap-1.5 border px-3 py-1.5 text-xs font-semibold"
					style="border-radius: var(--fe-radius-btn); {sourceType === 'external'
						? 'background-color: var(--fe-primary); color: var(--fe-primary-fg); border-color: var(--fe-primary);'
						: 'background-color: var(--fe-bg); color: var(--fe-ink); border-color: var(--fe-border);'}"
				>
					<ExternalLink class="h-3.5 w-3.5" />
					Link / Cookbook
				</button>
			</div>
		</div>

		<div class="grid gap-5 lg:grid-cols-12">
			<div class="space-y-4 lg:col-span-7">
				<div class="space-y-1.5">
					<label for="recipe-title" class="block text-sm font-semibold">Recipe title</label>
					<input
						id="recipe-title"
						name="title"
						type="text"
						required
						bind:value={title}
						placeholder="e.g. Crispy Polenta Fish Fingers"
						class="w-full border px-3.5 py-2.5 text-sm outline-none"
						style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
					/>
				</div>

				{#if sourceType === 'external'}
					<div
						class="space-y-3 border p-4"
						style="background-color: var(--fe-bg); border-color: var(--fe-border); border-radius: var(--fe-radius-btn);"
					>
						<div class="space-y-1.5">
							<label for="source-url" class="block text-xs font-semibold">
								Original recipe URL <span class="font-normal" style="color: var(--fe-ink-muted);">(optional if adding a cookbook)</span>
							</label>
							<div class="flex gap-2">
								<input
									id="source-url"
									name="sourceUrl"
									type="url"
									bind:value={sourceUrl}
									placeholder="https://example.com/recipe"
									class="flex-1 border px-3 py-2 text-sm outline-none"
									style="background-color: var(--fe-surface); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
								/>
								<button
									type="button"
									disabled={extracting}
									onclick={() => runUrlExtract(sourceUrl, true)}
									class="fe-btn-secondary inline-flex shrink-0 cursor-pointer items-center gap-1.5 px-3 py-2 text-xs font-semibold disabled:opacity-60"
								>
									<Download class="h-3.5 w-3.5" />
									{extracting ? 'Reading...' : 'Auto-fill'}
								</button>
							</div>
						</div>

						<div class="border-t pt-3" style="border-color: var(--fe-border);">
							<p class="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold">
								<BookOpen class="h-3.5 w-3.5" style="color: var(--fe-secondary);" />
								Or cookbook / book reference
							</p>
							<div class="grid gap-2.5 sm:grid-cols-12">
								<div class="sm:col-span-6">
									<input
										type="text"
										name="bookTitle"
										bind:value={bookTitle}
										placeholder="Cookbook title (e.g. What Mummy Makes)"
										aria-label="Cookbook title"
										class="w-full border px-3 py-1.5 text-xs outline-none"
										style="background-color: var(--fe-surface); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
									/>
								</div>
								<div class="sm:col-span-4">
									<input
										type="text"
										name="bookAuthor"
										bind:value={bookAuthor}
										placeholder="Author"
										aria-label="Cookbook author"
										class="w-full border px-3 py-1.5 text-xs outline-none"
										style="background-color: var(--fe-surface); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
									/>
								</div>
								<div class="sm:col-span-2">
									<input
										type="text"
										name="bookPage"
										bind:value={bookPage}
										placeholder="Page"
										aria-label="Book page"
										class="fe-mono w-full border px-2.5 py-1.5 text-xs outline-none"
										style="background-color: var(--fe-surface); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
									/>
								</div>
							</div>
						</div>
					</div>
				{:else if !initial}
					<div
						class="space-y-2 border p-3.5"
						style="background-color: var(--fe-bg); border-color: var(--fe-border); border-radius: var(--fe-radius-btn);"
					>
						<label for="import-url" class="block text-xs font-semibold">
							Optional: Auto-fill from a recipe web page (schema.org/Recipe)
						</label>
						<div class="flex gap-2">
							<input
								id="import-url"
								type="url"
								bind:value={importUrl}
								placeholder="Paste recipe URL to pre-fill fields..."
								class="flex-1 border px-3 py-1.5 text-xs outline-none"
								style="background-color: var(--fe-surface); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
							/>
							<button
								type="button"
								disabled={extracting}
								onclick={() => runUrlExtract(importUrl, false)}
								class="fe-btn-secondary inline-flex shrink-0 cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
							>
								<Download class="h-3.5 w-3.5" />
								{extracting ? 'Importing...' : 'Auto-fill'}
							</button>
						</div>
					</div>
				{/if}

				{#if extractError}
					<p
						class="border px-3 py-2 text-xs font-medium"
						style="background-color: var(--fe-allergy-bg); border-color: var(--fe-allergy-border); color: var(--fe-allergy-fg); border-radius: var(--fe-radius-btn);"
					>
						{extractError}
					</p>
				{/if}

				{#if extractNotice}
					<p
						class="border px-3 py-2 text-xs font-medium"
						style="background-color: var(--fe-safe-bg); border-color: var(--fe-safe-border); color: var(--fe-safe-fg); border-radius: var(--fe-radius-btn);"
					>
						{extractNotice}
					</p>
				{/if}

				<div class="space-y-1.5">
					<label for="recipe-summary" class="block text-sm font-semibold">Short summary</label>
					<textarea
						id="recipe-summary"
						name="summary"
						rows="3"
						bind:value={summary}
						placeholder="What makes this dish work for fussy eaters? (e.g. mild, smooth, easy to serve separated)"
						class="w-full border px-3.5 py-2 text-sm outline-none"
						style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
					></textarea>
				</div>

				<div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
					<div class="space-y-1">
						<label for="prep-mins" class="block text-xs font-semibold">Prep (min)</label>
						<input
							id="prep-mins"
							name="prepMins"
							type="number"
							min="0"
							max="600"
							bind:value={prepMins}
							class="fe-mono w-full border px-3 py-2 text-sm outline-none"
							style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
						/>
					</div>
					<div class="space-y-1">
						<label for="cook-mins" class="block text-xs font-semibold">Cook (min)</label>
						<input
							id="cook-mins"
							name="cookMins"
							type="number"
							min="0"
							max="1440"
							bind:value={cookMins}
							class="fe-mono w-full border px-3 py-2 text-sm outline-none"
							style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
						/>
					</div>
					<div class="space-y-1">
						<label for="servings" class="block text-xs font-semibold">Servings</label>
						<input
							id="servings"
							name="servings"
							type="number"
							min="1"
							max="32"
							bind:value={servings}
							class="fe-mono w-full border px-3 py-2 text-sm outline-none"
							style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
						/>
					</div>
					<div class="space-y-1">
						<label for="yield-text" class="block text-xs font-semibold">Yield (opt.)</label>
						<input
							id="yield-text"
							name="yieldText"
							type="text"
							bind:value={yieldText}
							placeholder="e.g. 12 muffins"
							class="w-full border px-3 py-2 text-sm outline-none"
							style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
						/>
					</div>
				</div>
			</div>

			<!-- R2 PHOTO UPLOADER + FALLBACK ILLUSTRATION -->
			<div class="space-y-3 lg:col-span-5">
				<span class="block text-sm font-semibold">Recipe photo (Cloudflare R2)</span>

				<div
					class="overflow-hidden border"
					style="border-color: var(--fe-border); border-radius: var(--fe-radius-card);"
				>
					{#if imageKey}
						<div class="relative">
							<img src="/media/{imageKey}" alt="Uploaded recipe preview" class="h-44 w-full object-cover" />
							<button
								type="button"
								onclick={() => (imageKey = '')}
								class="fe-btn-secondary absolute top-2 right-2 inline-flex cursor-pointer items-center gap-1 px-2.5 py-1 text-xs font-semibold"
							>
								<X class="h-3.5 w-3.5" />
								Remove photo
							</button>
						</div>
					{:else}
						<RecipePlaceholderArt
							theme={placeholderTheme}
							variant="soft-summer"
							class="h-44 w-full object-cover"
						/>
					{/if}
				</div>

				<div class="flex flex-wrap items-center gap-2.5">
					<label
						class="fe-btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-3 py-2 text-xs font-semibold"
					>
						<Upload class="h-3.5 w-3.5" />
						{uploading ? 'Compressing & uploading...' : imageKey ? 'Replace photo' : 'Upload photo'}
						<input
							type="file"
							accept="image/webp,image/jpeg,image/png,image/avif"
							onchange={handlePhotoUpload}
							disabled={uploading}
							class="hidden"
							style="display: none;"
						/>
					</label>

					{#if !imageKey}
						<select
							name="placeholderTheme"
							bind:value={placeholderTheme}
							aria-label="Fallback illustration style"
							class="border px-2.5 py-2 text-xs font-medium"
							style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
						>
							{#each ART_THEMES as art (art.id)}
								<option value={art.id}>Art: {art.label}</option>
							{/each}
						</select>
					{:else}
						<input type="hidden" name="placeholderTheme" value={placeholderTheme} />
					{/if}
				</div>

				{#if uploadError}
					<p class="text-xs font-medium" style="color: var(--fe-allergy-fg);">{uploadError}</p>
				{/if}
				<p class="text-xs" style="color: var(--fe-ink-muted);">
					Photos are resized to WebP automatically before uploading to R2.
				</p>
			</div>
		</div>
	</section>

	<!-- 2. SENSORY, ALLERGENS & VISIBILITY -->
	<section class="fe-surface space-y-5 p-6">
		<h2 class="fe-display border-b pb-3 text-lg font-bold" style="border-color: var(--fe-border);">
			2. Sensory profile, allergens &amp; sharing
		</h2>

		<div class="grid gap-6 md:grid-cols-2">
			<div class="space-y-2">
				<span class="block text-xs font-semibold uppercase" style="color: var(--fe-ink-muted);">
					Textures
				</span>
				<div class="flex flex-wrap gap-2">
					{#each TEXTURES as tex (tex)}
						{@const active = selectedTextures.includes(tex)}
						{#if active}
							<input type="hidden" name="textures" value={tex} />
						{/if}
						<button
							type="button"
							onclick={() => (selectedTextures = toggleIn(selectedTextures, tex))}
							class="fe-pill cursor-pointer border px-3 py-1 text-xs font-semibold capitalize"
							style={active
								? 'background-color: var(--fe-secondary); color: var(--fe-secondary-fg); border-color: var(--fe-secondary);'
								: 'background-color: var(--fe-bg); color: var(--fe-ink); border-color: var(--fe-border);'}
						>
							{tex}
						</button>
					{/each}
				</div>
			</div>

			<div class="space-y-2">
				<span class="block text-xs font-semibold uppercase" style="color: var(--fe-ink-muted);">
					Contains allergens (auto-merged with ingredients)
				</span>
				<div class="flex flex-wrap gap-2">
					{#each ALLERGENS as allergen (allergen.value)}
						{@const active = selectedAllergens.map(normalizeAllergen).includes(allergen.value)}
						{#if active}
							<input type="hidden" name="allergens" value={allergen.value} />
						{/if}
						<button
							type="button"
							onclick={() =>
								(selectedAllergens = toggleIn(selectedAllergens.map(normalizeAllergen), allergen.value))}
							class="fe-pill cursor-pointer border px-3 py-1 text-xs font-semibold"
							style={active
								? 'background-color: var(--fe-allergy-bg); color: var(--fe-allergy-fg); border-color: var(--fe-allergy-border);'
								: 'background-color: var(--fe-bg); color: var(--fe-ink); border-color: var(--fe-border);'}
						>
							{allergen.label}
						</button>
					{/each}
				</div>
			</div>
		</div>

		<div class="grid gap-4 border-t pt-5 sm:grid-cols-3" style="border-color: var(--fe-border);">
			<div class="space-y-1.5">
				<label for="serving-temp" class="block text-xs font-semibold uppercase" style="color: var(--fe-ink-muted);">
					Serving temperature
				</label>
				<select
					id="serving-temp"
					name="servingTemp"
					bind:value={servingTemp}
					class="w-full border px-3 py-2 text-sm"
					style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
				>
					<option value="warm">Warm</option>
					<option value="cold">Cold</option>
					<option value="room-temp">Room temperature</option>
				</select>
			</div>

			<div class="space-y-1.5">
				<label for="visibility" class="block text-xs font-semibold uppercase" style="color: var(--fe-ink-muted);">
					Visibility
				</label>
				<select
					id="visibility"
					name="visibility"
					bind:value={visibility}
					class="w-full border px-3 py-2 text-sm"
					style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
				>
					<option value="household">Household only (private)</option>
					<option value="public">Everyone (shared club library)</option>
				</select>
			</div>

			<div class="flex items-end pb-2">
				<label class="inline-flex cursor-pointer items-center gap-2 text-sm font-medium">
					<input
						type="checkbox"
						name="isSeparatedFriendly"
						bind:checked={isSeparatedFriendly}
						class="h-4 w-4"
					/>
					Can serve separated / deconstructed
				</label>
			</div>
		</div>

		{#if allTags.length > 0}
			<div class="space-y-2 border-t pt-4" style="border-color: var(--fe-border);">
				<span class="block text-xs font-semibold uppercase" style="color: var(--fe-ink-muted);">
					Tags
				</span>
				<div class="flex flex-wrap gap-1.5">
					{#each allTags as tag (tag.id)}
						{@const active = selectedTags.includes(tag.slug)}
						{#if active}
							<input type="hidden" name="tagSlugs" value={tag.slug} />
						{/if}
						<button
							type="button"
							onclick={() => (selectedTags = toggleIn(selectedTags, tag.slug))}
							class="fe-pill cursor-pointer border px-2.5 py-1 text-xs font-medium"
							style={active
								? 'background-color: var(--fe-primary); color: var(--fe-primary-fg); border-color: var(--fe-primary);'
								: 'background-color: var(--fe-bg); color: var(--fe-ink-muted); border-color: var(--fe-border);'}
						>
							{tag.label}
						</button>
					{/each}
				</div>
			</div>
		{/if}
	</section>

	<!-- 3. INGREDIENTS -->
	<section class="fe-surface space-y-4 p-6">
		<div class="flex items-center justify-between border-b pb-3" style="border-color: var(--fe-border);">
			<div>
				<h2 class="fe-display text-lg font-bold">3. Ingredients</h2>
				<p class="text-xs" style="color: var(--fe-ink-muted);">
					Structured quantities power serving scaling and automatic shopping list totals.
				</p>
			</div>
			<button
				type="button"
				onclick={addIngredientRow}
				class="fe-btn-secondary inline-flex cursor-pointer items-center gap-1 px-3 py-1.5 text-xs font-semibold"
			>
				<Plus class="h-3.5 w-3.5" />
				Add row
			</button>
		</div>

		<div class="space-y-2.5">
			{#each ingredientRows as row, idx (idx)}
				<div class="grid grid-cols-12 items-center gap-2">
					<input
						type="number"
						step="any"
						min="0"
						bind:value={row.quantity}
						placeholder="Qty"
						aria-label="Quantity"
						class="fe-mono col-span-3 border px-2.5 py-2 text-sm sm:col-span-1"
						style="background-color: var(--fe-bg); border-color: var(--fe-border); border-radius: var(--fe-radius-btn);"
					/>
					<input
						type="text"
						bind:value={row.unit}
						placeholder="Unit"
						aria-label="Unit"
						class="col-span-4 border px-2.5 py-2 text-sm sm:col-span-2"
						style="background-color: var(--fe-bg); border-color: var(--fe-border); border-radius: var(--fe-radius-btn);"
					/>
					<input
						type="text"
						list="recipe-canonical-ingredients"
						bind:value={row.rawName}
						placeholder="Ingredient name"
						aria-label="Ingredient name"
						class="col-span-5 border px-2.5 py-2 text-sm sm:col-span-3"
						style="background-color: var(--fe-bg); border-color: var(--fe-border); border-radius: var(--fe-radius-btn);"
					/>
					<input
						type="text"
						bind:value={row.prepNote}
						placeholder="Prep note"
						aria-label="Prep note"
						class="col-span-6 border px-2.5 py-2 text-sm sm:col-span-2"
						style="background-color: var(--fe-bg); border-color: var(--fe-border); border-radius: var(--fe-radius-btn);"
					/>
					<input
						type="text"
						bind:value={row.groupName}
						placeholder="Group (e.g. Sauce)"
						aria-label="Ingredient group"
						class="col-span-6 border px-2.5 py-2 text-sm sm:col-span-2"
						style="background-color: var(--fe-bg); border-color: var(--fe-border); border-radius: var(--fe-radius-btn);"
					/>
					<label class="col-span-6 inline-flex cursor-pointer items-center gap-1.5 text-xs sm:col-span-1">
						<input type="checkbox" bind:checked={row.isOptional} />
						Opt.
					</label>
					<button
						type="button"
						onclick={() => removeIngredientRow(idx)}
						class="col-span-6 flex cursor-pointer justify-end p-1.5 opacity-70 hover:opacity-100 sm:col-span-1"
						aria-label="Remove ingredient row"
					>
						<Trash2 class="h-4 w-4" />
					</button>
				</div>
			{/each}
		</div>
	</section>

	<!-- 4. METHOD STEPS (INTERNAL RECIPES ONLY) -->
	{#if sourceType === 'internal'}
		<section class="fe-surface space-y-4 p-6">
			<div class="flex items-center justify-between border-b pb-3" style="border-color: var(--fe-border);">
				<div>
					<h2 class="fe-display text-lg font-bold">4. Method &amp; fussy-eater tweaks</h2>
					<p class="text-xs" style="color: var(--fe-ink-muted);">
						Optionally attach a fussy-eater tweak to any step (e.g. reserving plain portions before saucing).
					</p>
				</div>
				<button
					type="button"
					onclick={addStepRow}
					class="fe-btn-secondary inline-flex cursor-pointer items-center gap-1 px-3 py-1.5 text-xs font-semibold"
				>
					<Plus class="h-3.5 w-3.5" />
					Add step
				</button>
			</div>

			<div class="space-y-4">
				{#each stepRows as step, idx (idx)}
					<div
						class="space-y-2 border p-4"
						style="background-color: var(--fe-bg); border-color: var(--fe-border); border-radius: var(--fe-radius-btn);"
					>
						<div class="flex items-center justify-between">
							<span class="fe-mono text-xs font-bold" style="color: var(--fe-primary);">
								Step {idx + 1}
							</span>
							<button
								type="button"
								onclick={() => removeStepRow(idx)}
								class="cursor-pointer p-1 opacity-70 hover:opacity-100"
								aria-label="Remove step {idx + 1}"
							>
								<Trash2 class="h-3.5 w-3.5" />
							</button>
						</div>

						<textarea
							rows="2"
							bind:value={step.instruction}
							placeholder="Describe this cooking step clearly..."
							class="w-full border px-3 py-2 text-sm outline-none"
							style="background-color: var(--fe-surface); border-color: var(--fe-border); border-radius: var(--fe-radius-btn);"
						></textarea>

						<input
							type="text"
							bind:value={step.fussyEaterTip}
							placeholder="Optional fussy-eater tweak for this step..."
							class="w-full border px-3 py-1.5 text-xs outline-none"
							style="background-color: var(--fe-surface); border-color: var(--fe-border); border-radius: var(--fe-radius-btn);"
						/>
					</div>
				{/each}
			</div>
		</section>
	{/if}

	<!-- SUBMIT FOOTER -->
	<div class="flex flex-wrap items-center justify-end gap-3">
		<a href={cancelHref} class="fe-btn-secondary px-5 py-2.5 text-sm font-semibold">Cancel</a>
		<button
			type="submit"
			disabled={submitting || uploading}
			class="fe-btn-primary cursor-pointer px-6 py-2.5 text-sm font-semibold disabled:opacity-60"
		>
			{submitting ? 'Saving...' : submitLabel}
		</button>
	</div>

	<datalist id="recipe-canonical-ingredients">
		{#each canonicalIngredients as ing (ing.id)}
			<option value={ing.name}></option>
		{/each}
	</datalist>
</form>
