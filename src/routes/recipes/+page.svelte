<script lang="ts">
	import type { PageData } from './$types';
	import { evaluateHouseholdCompatibility } from '#lib/domain/compatibility';
	import { STANDARD_ALLERGEN_OPTIONS, normalizeAllergen } from '#lib/domain/allergens';
	import RecipePlaceholderArt from '#lib/components/RecipePlaceholderArt.svelte';
	import CompatibilityStrip from '#lib/components/CompatibilityStrip.svelte';
	import {
		Search,
		Plus,
		Clock,
		Check,
		X,
		Heart,
		ExternalLink,
		Lock,
		BookOpen,
		ChevronLeft,
		ChevronRight
	} from '@lucide/svelte';

	let { data }: { data: PageData } = $props();

	let searchQuery = $state('');
	let scope = $state<'all' | 'household' | 'favorites'>('all');
	let sortBy = $state<'newest' | 'quickest' | 'az'>('newest');
	let fitsEveryoneOnly = $state(false);
	let excludedAllergens = $state<string[]>([]);
	let textureFilter = $state<string | null>(null);
	let tempFilter = $state<'all' | 'warm' | 'cold' | 'room-temp'>('all');
	let separatedOnly = $state(false);
	let quickOnly = $state(false);
	let tagFilter = $state('');

	$effect(() => {
		if (data.initialTag) {
			tagFilter = data.initialTag;
		}
	});

	// Interactive "who's eating" toggle when signed in with eaters
	let activeEaterIds = $state<string[]>([]);
	$effect(() => {
		if (activeEaterIds.length === 0 && data.eaters.length > 0) {
			activeEaterIds = data.eaters.map((e) => e.id);
		}
	});

	function toggleEater(id: string) {
		if (activeEaterIds.includes(id)) {
			if (activeEaterIds.length > 1) {
				activeEaterIds = activeEaterIds.filter((e) => e !== id);
			}
		} else {
			activeEaterIds = [...activeEaterIds, id];
		}
	}

	function toggleAllergen(allergen: string) {
		excludedAllergens = excludedAllergens.includes(allergen)
			? excludedAllergens.filter((a) => a !== allergen)
			: [...excludedAllergens, allergen];
	}

	const activeEaters = $derived(data.eaters.filter((e) => activeEaterIds.includes(e.id)));

	const enriched = $derived(
		data.recipes.map((recipe) => ({
			recipe,
			compatibility: evaluateHouseholdCompatibility(
				{
					allergens: recipe.allergens,
					textures: recipe.textures,
					ingredients: recipe.ingredients.map((i) => ({
						rawName: i.rawName,
						canonicalSlug: i.canonicalSlug,
						allergens: i.allergens,
						isOptional: i.isOptional
					}))
				},
				activeEaters
			)
		}))
	);

	const filtered = $derived.by(() => {
		const list = enriched.filter(({ recipe, compatibility }) => {
			if (scope === 'household' && recipe.householdId !== data.activeHousehold?.id) return false;
			if (scope === 'favorites' && !recipe.householdNote?.isFavorite) return false;

			if (searchQuery.trim()) {
				const q = searchQuery.toLowerCase();
				const hit =
					recipe.title.toLowerCase().includes(q) ||
					recipe.summary.toLowerCase().includes(q) ||
					recipe.ingredients.some((i) => i.rawName.toLowerCase().includes(q)) ||
					recipe.tags.some((t) => t.label.toLowerCase().includes(q));
				if (!hit) return false;
			}

			if (fitsEveryoneOnly && activeEaters.length > 0 && compatibility.overall !== 'safe') {
				return false;
			}

			for (const allergen of excludedAllergens) {
				if (recipe.allergens.map(normalizeAllergen).includes(normalizeAllergen(allergen))) {
					return false;
				}
			}

			if (textureFilter && !recipe.textures.includes(textureFilter)) return false;
			if (tempFilter !== 'all' && recipe.servingTemp !== tempFilter) return false;
			if (separatedOnly && !recipe.isSeparatedFriendly) return false;
			if (quickOnly && recipe.prepMins + recipe.cookMins > 25) return false;
			if (tagFilter && !recipe.tags.some((t) => t.slug === tagFilter)) return false;

			return true;
		});

		const sorted = [...list];
		if (sortBy === 'quickest') {
			sorted.sort(
				(a, b) => a.recipe.prepMins + a.recipe.cookMins - (b.recipe.prepMins + b.recipe.cookMins)
			);
		} else if (sortBy === 'az') {
			sorted.sort((a, b) => a.recipe.title.localeCompare(b.recipe.title));
		} else {
			sorted.sort((a, b) => b.recipe.createdAt - a.recipe.createdAt);
		}
		return sorted;
	});

	const PAGE_SIZE = 12;
	let currentPage = $state(1);

	const totalPages = $derived(Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)));
	const safePage = $derived(Math.min(currentPage, totalPages));
	const paginated = $derived(
		filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)
	);

	function goToPage(page: number) {
		currentPage = Math.max(1, Math.min(totalPages, page));
		if (typeof window !== 'undefined') {
			window.scrollTo({ top: 0, behavior: 'smooth' });
		}
	}

	const hasActiveFilters = $derived(
		Boolean(
			searchQuery.trim() ||
				scope !== 'all' ||
				fitsEveryoneOnly ||
				excludedAllergens.length > 0 ||
				textureFilter ||
				tempFilter !== 'all' ||
				separatedOnly ||
				quickOnly ||
				tagFilter
		)
	);

	function clearFilters() {
		searchQuery = '';
		scope = 'all';
		fitsEveryoneOnly = false;
		excludedAllergens = [];
		textureFilter = null;
		tempFilter = 'all';
		separatedOnly = false;
		quickOnly = false;
		tagFilter = '';
		currentPage = 1;
	}

	const ALLERGEN_FILTERS = STANDARD_ALLERGEN_OPTIONS.slice(0, 6).map((a) => ({
		id: a.value,
		label: `${a.label}-free`
	}));
	const MORE_ALLERGEN_FILTERS = STANDARD_ALLERGEN_OPTIONS.slice(6).map((a) => ({
		id: a.value,
		label: `${a.label}-free`
	}));
	let showAllAllergens = $state(false);
</script>

<svelte:head>
	<title>Recipes — Fussy Eater Club</title>
</svelte:head>

<div class="mx-auto max-w-6xl px-5 py-10 sm:px-8">
	<!-- HEADER -->
	<div
		class="flex flex-col justify-between gap-5 border-b pb-6 sm:flex-row sm:items-end"
		style="border-color: var(--fe-border);"
	>
		<div class="space-y-1">
			<p class="text-xs font-semibold tracking-[0.14em] uppercase" style="color: var(--fe-secondary);">
				Recipe box
			</p>
			<h1 class="fe-display text-3xl font-bold">Recipes</h1>
			<p class="text-sm" style="color: var(--fe-ink-muted);">
				Filter by allergens, texture, serving temperature, and who is eating tonight.
			</p>
		</div>

		<div class="flex items-center gap-3">
			{#if data.user}
				<a
					href="/recipes/new"
					class="fe-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold"
				>
					<Plus class="h-4 w-4" />
					Add recipe
				</a>
			{:else}
				<a
					href="/login?next=/recipes/new"
					class="fe-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold"
				>
					<Plus class="h-4 w-4" />
					Sign in to add recipe
				</a>
			{/if}
		</div>
	</div>

	<!-- EATER SWITCHER BAR (SIGNED IN) -->
	{#if data.eaters.length > 0}
		<div
			class="flex flex-wrap items-center justify-between gap-3 border-b py-3.5"
			style="border-color: var(--fe-border);"
		>
			<div class="flex flex-wrap items-center gap-2">
				<span class="mr-1 text-xs font-semibold tracking-wide uppercase" style="color: var(--fe-ink-muted);">
					At the table
				</span>
				{#each data.eaters as eater (eater.id)}
					{@const active = activeEaterIds.includes(eater.id)}
					<button
						type="button"
						onclick={() => toggleEater(eater.id)}
						class="fe-pill inline-flex cursor-pointer items-center gap-2 border px-3 py-1 text-xs font-semibold transition-colors"
						style={active
							? 'background-color: var(--fe-primary); color: var(--fe-primary-fg); border-color: var(--fe-primary);'
							: 'background-color: var(--fe-surface); color: var(--fe-ink-muted); border-color: var(--fe-border);'}
					>
						<span
							class="inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold"
							style={active
								? 'background-color: rgb(255 255 255 / 0.22); color: #ffffff;'
								: 'background-color: var(--fe-bg-subtle); color: var(--fe-ink);'}
						>
							{eater.name.charAt(0).toUpperCase()}
						</span>
						<span>{eater.name}</span>
					</button>
				{/each}
			</div>

			<a
				href="/household"
				class="text-xs font-semibold underline underline-offset-4"
				style="color: var(--fe-primary);"
			>
				Edit eater profiles
			</a>
		</div>
	{/if}

	<!-- SENSORY, ALLERGY & SCOPE FILTER BAR -->
	<div class="space-y-3 border-b py-4" style="border-color: var(--fe-border);">
		<div class="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
			<!-- Search -->
			<div class="relative flex-1 md:max-w-md">
				<Search
					class="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
					style="color: var(--fe-ink-muted);"
				/>
				<input
					type="search"
					bind:value={searchQuery}
					placeholder="Search dishes, ingredients, or tags..."
					class="w-full border py-2 pr-3 pl-9 text-sm outline-none"
					style="background-color: var(--fe-surface); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
				/>
			</div>

			<div class="flex flex-wrap items-center gap-2.5">
				{#if data.user}
					<div
						class="inline-flex border p-0.5 text-xs"
						style="background-color: var(--fe-surface); border-color: var(--fe-border); border-radius: var(--fe-radius-btn);"
					>
						{#each [['all', 'All'], ['household', 'My household'], ['favorites', 'Favourites']] as [val, label] (val)}
							<button
								type="button"
								onclick={() => (scope = val as 'all' | 'household' | 'favorites')}
								class="cursor-pointer px-2.5 py-1 font-semibold transition-colors"
								style="border-radius: 2px; {scope === val
									? 'background-color: var(--fe-primary); color: var(--fe-primary-fg);'
									: 'color: var(--fe-ink-muted);'}"
							>
								{label}
							</button>
						{/each}
					</div>
				{/if}

				<select
					bind:value={tempFilter}
					aria-label="Filter by serving temperature"
					class="border px-2.5 py-1.5 text-xs font-medium"
					style="background-color: var(--fe-surface); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
				>
					<option value="all">Any temp</option>
					<option value="warm">Warm</option>
					<option value="cold">Cold</option>
					<option value="room-temp">Room temp</option>
				</select>

				<select
					bind:value={sortBy}
					aria-label="Sort recipes"
					class="border px-2.5 py-1.5 text-xs font-medium"
					style="background-color: var(--fe-surface); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
				>
					<option value="newest">Newest</option>
					<option value="quickest">Quickest</option>
					<option value="az">A–Z</option>
				</select>
			</div>
		</div>

		<!-- Sensory & Allergen Filter Chips -->
		<div class="flex flex-wrap items-center gap-2">
			{#if activeEaters.length > 0}
				<button
					type="button"
					onclick={() => (fitsEveryoneOnly = !fitsEveryoneOnly)}
					class="fe-pill inline-flex cursor-pointer items-center gap-1.5 border px-3 py-1 text-xs font-semibold transition-colors"
					style={fitsEveryoneOnly
						? 'background-color: var(--fe-safe-bg); color: var(--fe-safe-fg); border-color: var(--fe-safe-border);'
						: 'background-color: var(--fe-surface); color: var(--fe-ink); border-color: var(--fe-border);'}
				>
					{#if fitsEveryoneOnly}
						<Check class="h-3.5 w-3.5" />
					{/if}
					Fits everyone
				</button>
			{/if}

			{#each ALLERGEN_FILTERS as allergen (allergen.id)}
				{@const active = excludedAllergens.includes(allergen.id)}
				<button
					type="button"
					onclick={() => toggleAllergen(allergen.id)}
					class="fe-pill cursor-pointer border px-3 py-1 text-xs font-semibold transition-colors"
					style={active
						? 'background-color: var(--fe-accent); color: var(--fe-accent-fg); border-color: var(--fe-accent);'
						: 'background-color: var(--fe-surface); color: var(--fe-ink); border-color: var(--fe-border);'}
				>
					{allergen.label}
				</button>
			{/each}

			{#if showAllAllergens}
				{#each MORE_ALLERGEN_FILTERS as allergen (allergen.id)}
					{@const active = excludedAllergens.includes(allergen.id)}
					<button
						type="button"
						onclick={() => toggleAllergen(allergen.id)}
						class="fe-pill cursor-pointer border px-3 py-1 text-xs font-semibold transition-colors"
						style={active
							? 'background-color: var(--fe-accent); color: var(--fe-accent-fg); border-color: var(--fe-accent);'
							: 'background-color: var(--fe-surface); color: var(--fe-ink); border-color: var(--fe-border);'}
					>
						{allergen.label}
					</button>
				{/each}
			{/if}

			<button
				type="button"
				onclick={() => (showAllAllergens = !showAllAllergens)}
				class="cursor-pointer px-2 py-1 text-xs font-medium underline"
				style="color: var(--fe-primary);"
			>
				{showAllAllergens ? 'Fewer allergens' : '+9 allergens'}
			</button>

			{#each ['smooth', 'crunchy', 'soft', 'creamy'] as tex (tex)}
				<button
					type="button"
					onclick={() => (textureFilter = textureFilter === tex ? null : tex)}
					class="fe-pill cursor-pointer border px-3 py-1 text-xs font-medium capitalize transition-colors"
					style={textureFilter === tex
						? 'background-color: var(--fe-secondary); color: var(--fe-secondary-fg); border-color: var(--fe-secondary);'
						: 'background-color: var(--fe-surface); color: var(--fe-ink); border-color: var(--fe-border);'}
				>
					{tex}
				</button>
			{/each}

			<button
				type="button"
				onclick={() => (separatedOnly = !separatedOnly)}
				class="fe-pill cursor-pointer border px-3 py-1 text-xs font-medium transition-colors"
				style={separatedOnly
					? 'background-color: var(--fe-secondary); color: var(--fe-secondary-fg); border-color: var(--fe-secondary);'
					: 'background-color: var(--fe-surface); color: var(--fe-ink); border-color: var(--fe-border);'}
			>
				Separated
			</button>

			<button
				type="button"
				onclick={() => (quickOnly = !quickOnly)}
				class="fe-pill fe-mono cursor-pointer border px-3 py-1 text-xs font-medium transition-colors"
				style={quickOnly
					? 'background-color: var(--fe-secondary); color: var(--fe-secondary-fg); border-color: var(--fe-secondary);'
					: 'background-color: var(--fe-surface); color: var(--fe-ink); border-color: var(--fe-border);'}
			>
				&le; 25m
			</button>

			{#if tagFilter}
				<button
					type="button"
					onclick={() => (tagFilter = '')}
					class="fe-pill inline-flex cursor-pointer items-center gap-1 border px-2.5 py-1 text-xs font-semibold"
					style="background-color: var(--fe-primary); color: var(--fe-primary-fg); border-color: var(--fe-primary);"
				>
					Tag: {tagFilter}
					<X class="h-3 w-3" />
				</button>
			{/if}

			{#if hasActiveFilters}
				<button
					type="button"
					onclick={clearFilters}
					class="ml-1 inline-flex cursor-pointer items-center gap-1 text-xs font-semibold underline"
					style="color: var(--fe-accent);"
				>
					Reset all
				</button>
			{/if}
		</div>
	</div>

	<!-- RESULTS COUNT -->
	<div class="mt-5 flex items-center justify-between text-xs" style="color: var(--fe-ink-muted);">
		<span class="fe-mono">
			{#if totalPages > 1}
				Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length} matching ({data.recipes.length} total)
			{:else}
				Showing {filtered.length} of {data.recipes.length} {data.recipes.length === 1 ? 'recipe' : 'recipes'}
			{/if}
		</span>
		{#if !data.user}
			<span>
				<a href="/login?next=/recipes" class="font-semibold underline" style="color: var(--fe-primary);">
					Log in
				</a>
				to score recipes against your household’s allergies &amp; dislikes.
			</span>
		{/if}
	</div>

	<!-- RECIPE GRID (1-col mobile, 2-col tablet, 3-col desktop) -->
	{#if filtered.length === 0}
		<div class="fe-surface mt-6 p-12 text-center">
			<h2 class="fe-display text-lg font-bold">No matching recipes found</h2>
			<p class="mt-1 text-sm" style="color: var(--fe-ink-muted);">
				Try clearing a filter or add your own family recipe.
			</p>
			<div class="mt-5 flex justify-center gap-3">
				{#if hasActiveFilters}
					<button
						type="button"
						onclick={clearFilters}
						class="fe-btn-secondary cursor-pointer px-4 py-2 text-sm font-semibold"
					>
						Reset filters
					</button>
				{/if}
				{#if data.user}
					<a href="/recipes/new" class="fe-btn-primary px-4 py-2 text-sm font-semibold">
						Add a recipe
					</a>
				{/if}
			</div>
		</div>
	{:else}
		<div class="mt-6 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
			{#each paginated as { recipe, compatibility } (recipe.id)}
				<article class="fe-surface fe-surface-interactive flex flex-col overflow-hidden">
					<a href="/recipes/{recipe.slug}" class="relative block">
						{#if recipe.imageUrl}
							<img
								src={recipe.imageUrl}
								alt={recipe.title}
								class="h-44 w-full object-cover"
								loading="lazy"
							/>
						{:else}
							<RecipePlaceholderArt
								theme={recipe.placeholderTheme}
								variant="soft-summer"
								class="h-44 w-full object-cover"
							/>
						{/if}

						<div class="absolute top-2.5 right-2.5 flex items-center gap-1.5">
							{#if recipe.visibility === 'household'}
								<span
									class="fe-pill inline-flex items-center gap-1 border px-2 py-0.5 text-[11px] font-semibold"
									style="background-color: var(--fe-surface); border-color: var(--fe-border); color: var(--fe-ink);"
								>
									<Lock class="h-3 w-3" />
									Household
								</span>
							{/if}
							{#if recipe.sourceType === 'external'}
								<span
									class="fe-pill inline-flex items-center gap-1 border px-2 py-0.5 text-[11px] font-semibold"
									style="background-color: var(--fe-surface); border-color: var(--fe-border); color: var(--fe-ink);"
								>
									{#if recipe.sourceReference?.bookTitle && !recipe.sourceUrl}
										<BookOpen class="h-3 w-3" />
										Cookbook
									{:else}
										<ExternalLink class="h-3 w-3" />
										External
									{/if}
								</span>
							{/if}
							{#if recipe.householdNote?.isFavorite}
								<span
									class="fe-pill inline-flex items-center border p-1"
									style="background-color: var(--fe-accent-soft); border-color: var(--fe-allergy-border); color: var(--fe-accent);"
									title="Household favourite"
								>
									<Heart class="h-3.5 w-3.5 fill-current" />
								</span>
							{/if}
						</div>
					</a>

					<div class="flex flex-1 flex-col justify-between gap-4 p-5">
						<div>
							<div
								class="flex items-center justify-between gap-2 text-xs font-medium"
								style="color: var(--fe-ink-muted);"
							>
								<span class="truncate capitalize">
									{recipe.textures.length > 0 ? recipe.textures.join(' · ') : recipe.servingTemp}
									{#if recipe.textures.length > 0}
										&middot; {recipe.servingTemp}
									{/if}
								</span>
								<span class="fe-mono inline-flex shrink-0 items-center gap-1">
									<Clock class="h-3.5 w-3.5" />
									{recipe.prepMins + recipe.cookMins}m
								</span>
							</div>

							<a
								href="/recipes/{recipe.slug}"
								class="fe-display mt-2 block text-lg leading-snug font-bold hover:underline"
							>
								{recipe.title}
							</a>

							{#if recipe.summary}
								<p class="mt-1.5 line-clamp-2 text-sm leading-relaxed" style="color: var(--fe-ink-muted);">
									{recipe.summary}
								</p>
							{/if}
						</div>

						<div class="space-y-3 border-t pt-3.5" style="border-color: var(--fe-border);">
							{#if activeEaters.length > 0}
								<CompatibilityStrip {compatibility} compact={true} />
							{:else if recipe.allergens.length > 0}
								<p class="text-xs" style="color: var(--fe-ink-muted);">
									Contains: <span class="capitalize">{recipe.allergens.join(', ')}</span>
								</p>
							{:else}
								<p class="text-xs font-medium" style="color: var(--fe-safe-fg);">
									Top-allergen free
								</p>
							{/if}

							<div class="flex items-center justify-between text-xs">
								<a
									href="/recipes/{recipe.slug}"
									class="font-semibold hover:underline"
									style="color: var(--fe-primary);"
								>
									View recipe &rarr;
								</a>
								{#if recipe.isSeparatedFriendly}
									<span style="color: var(--fe-secondary);">Can serve separated</span>
								{/if}
							</div>
						</div>
					</div>
				</article>
			{/each}
		</div>

		{#if totalPages > 1}
			<nav
				aria-label="Recipe catalog pages"
				class="mt-8 flex items-center justify-between border-t pt-6"
				style="border-color: var(--fe-border);"
			>
				<button
					type="button"
					disabled={safePage <= 1}
					onclick={() => goToPage(safePage - 1)}
					class="fe-btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-3.5 py-2 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40"
				>
					<ChevronLeft class="h-4 w-4" />
					Previous
				</button>

				<div class="flex items-center gap-1.5">
					{#each Array.from({ length: totalPages }, (_, i) => i + 1) as pageNum (pageNum)}
						<button
							type="button"
							onclick={() => goToPage(pageNum)}
							aria-current={pageNum === safePage ? 'page' : undefined}
							class="fe-mono cursor-pointer border px-3 py-1.5 text-xs font-bold"
							style="border-radius: var(--fe-radius-btn); {pageNum === safePage
								? 'background-color: var(--fe-primary); color: var(--fe-primary-fg); border-color: var(--fe-primary);'
								: 'background-color: var(--fe-surface); color: var(--fe-ink); border-color: var(--fe-border);'}"
						>
							{pageNum}
						</button>
					{/each}
				</div>

				<button
					type="button"
					disabled={safePage >= totalPages}
					onclick={() => goToPage(safePage + 1)}
					class="fe-btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-3.5 py-2 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40"
				>
					Next
					<ChevronRight class="h-4 w-4" />
				</button>
			</nav>
		{/if}
	{/if}
</div>
