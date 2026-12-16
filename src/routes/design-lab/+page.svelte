<script lang="ts">
	import type { PageData } from './$types';
	import {
		THEMES,
		THEME_LIST,
		type ThemeId,
		type RadiusPreset,
		type SurfacePreset
	} from '#lib/themes';
	import { evaluateHouseholdCompatibility } from '#lib/domain/compatibility';
	import { formatScaledQuantity } from '#lib/domain/fractions';
	import RecipePlaceholderArt from '#lib/components/RecipePlaceholderArt.svelte';
	import CompatibilityStrip from '#lib/components/CompatibilityStrip.svelte';
	import type { LoadedRecipeCard } from '#lib/server/db/showcase';
	import {
		Search,
		Check,
		X,
		Minus,
		Plus,
		ArrowRight,
		Clock
	} from '@lucide/svelte';

	let { data }: { data: PageData } = $props();

	let theme = $state<ThemeId>('soft-summer');
	let radius = $state<RadiusPreset>('crisp');
	let surface = $state<SurfacePreset>('hairline');

	function selectTheme(next: ThemeId) {
		theme = next;
		if (typeof localStorage !== 'undefined') {
			localStorage.setItem('fe_theme', next);
		}
	}

	// Interactive household eater toggles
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

	const activeEaters = $derived(data.eaters.filter((e) => activeEaterIds.includes(e.id)));

	// Live Sensory & Allergy filters
	let searchQuery = $state('');
	let fitsEveryoneOnly = $state(false);
	let dairyFreeOnly = $state(false);
	let textureFilter = $state<string | null>(null);
	let quickOnly = $state(false);
	let separatedOnly = $state(false);

	const enrichedRecipes = $derived(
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

	const filteredRecipes = $derived(
		enrichedRecipes.filter(({ recipe, compatibility }) => {
			if (searchQuery.trim()) {
				const q = searchQuery.toLowerCase();
				const hit =
					recipe.title.toLowerCase().includes(q) ||
					recipe.summary.toLowerCase().includes(q) ||
					recipe.ingredients.some((i) => i.rawName.toLowerCase().includes(q));
				if (!hit) return false;
			}
			if (fitsEveryoneOnly && compatibility.overall !== 'safe') return false;
			if (dairyFreeOnly && recipe.allergens.includes('dairy')) return false;
			if (textureFilter && !recipe.textures.includes(textureFilter)) return false;
			if (quickOnly && recipe.prepMins + recipe.cookMins > 25) return false;
			if (separatedOnly && !recipe.isSeparatedFriendly) return false;
			return true;
		})
	);

	function clearFilters() {
		searchQuery = '';
		fitsEveryoneOnly = false;
		dairyFreeOnly = false;
		textureFilter = null;
		quickOnly = false;
		separatedOnly = false;
	}

	const hasActiveFilters = $derived(
		Boolean(
			searchQuery.trim() ||
				fitsEveryoneOnly ||
				dairyFreeOnly ||
				textureFilter ||
				quickOnly ||
				separatedOnly
		)
	);

	// Quick-peek recipe modal with live fraction scaler
	let selectedRecipe = $state<LoadedRecipeCard | null>(null);
	let scaledServings = $state(4);

	function openRecipe(recipe: LoadedRecipeCard) {
		selectedRecipe = recipe;
		scaledServings = recipe.servings;
	}

	const selectedCompatibility = $derived(
		selectedRecipe
			? evaluateHouseholdCompatibility(
					{
						allergens: selectedRecipe.allergens,
						textures: selectedRecipe.textures,
						ingredients: selectedRecipe.ingredients
					},
					activeEaters
				)
			: null
	);

	// Pick Velvet Hidden-Veg Bolognese or first available as the featured preview
	const heroFeature = $derived(
		enrichedRecipes.find((r) => r.recipe.slug === 'velvet-hidden-veg-bolognese') ??
			enrichedRecipes[0]
	);

	// Weekly planner + shopping sheet data
	const weekPlan = $derived([
		{ day: 'Mon', date: '11', item: enrichedRecipes[0] ?? null, custom: null },
		{ day: 'Tue', date: '12', item: enrichedRecipes[1] ?? null, custom: null },
		{ day: 'Wed', date: '13', item: null, custom: 'Leftover Bolognese & toast soldiers' },
		{ day: 'Thu', date: '14', item: enrichedRecipes[2] ?? null, custom: null },
		{ day: 'Fri', date: '15', item: enrichedRecipes[4] ?? null, custom: null }
	]);

	let checkedGroceryIds = $state<string[]>(['g-2']);
	const sampleGroceries = [
		{ id: 'g-1', aisle: 'Produce', label: 'Carrots', qty: '6 medium', sources: 'Bolognese, Lentil Soup', allergen: null },
		{ id: 'g-2', aisle: 'Produce', label: 'Sweet potatoes', qty: '3 large', sources: 'Dippers, Lentil Soup', allergen: null },
		{ id: 'g-3', aisle: 'Meat & Fish', label: 'Lean beef mince', qty: '800g', sources: 'Bolognese, Taco Board', allergen: null },
		{ id: 'g-4', aisle: 'Meat & Fish', label: 'Chicken breast strips', qty: '500g', sources: 'Cornflake Dippers', allergen: null },
		{ id: 'g-5', aisle: 'Pantry', label: 'Smooth tomato passata', qty: '500ml', sources: 'Bolognese', allergen: null },
		{ id: 'g-6', aisle: 'Dairy & Alt', label: 'Mild cheddar (optional)', qty: '120g', sources: 'Taco Board', allergen: 'Dairy — Leo' }
	];

	function toggleGrocery(id: string) {
		checkedGroceryIds = checkedGroceryIds.includes(id)
			? checkedGroceryIds.filter((i) => i !== id)
			: [...checkedGroceryIds, id];
	}

	const themeMeta = $derived(THEMES[theme]);
</script>

<svelte:head>
	<title>Design Lab — Fussy Eater Club</title>
</svelte:head>

<div
	data-theme={theme}
	data-radius={radius}
	data-surface={surface}
	class="min-h-screen transition-colors duration-200"
	style="background-color: var(--fe-bg); color: var(--fe-ink); font-family: var(--fe-font-sans);"
>
	<!-- QUIET WORKBENCH CONTROLS -->
	<div
		class="sticky top-0 z-40 border-b"
		style="background-color: var(--fe-surface); border-color: var(--fe-border);"
	>
		<div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-2.5 sm:px-8">
			<div class="flex items-center gap-3 text-xs">
				<span class="font-bold tracking-wide uppercase" style="color: var(--fe-primary);">
					Design Lab
				</span>
				<span style="color: var(--fe-border-strong);">/</span>
				<span class="fe-mono" style="color: var(--fe-ink-muted);">
					Atkinson Hyperlegible Next · {data.source === 'd1' ? 'D1 Live' : 'Seed'}
				</span>
			</div>

			<!-- 3 Summer Sub-Season Switcher -->
			<div
				class="flex items-center gap-1 border p-0.5"
				style="background-color: var(--fe-bg); border-color: var(--fe-border); border-radius: var(--fe-radius-btn);"
				role="tablist"
				aria-label="Seasonal palette selector"
			>
				{#each THEME_LIST as item (item.id)}
					<button
						type="button"
						role="tab"
						aria-selected={theme === item.id}
						onclick={() => selectTheme(item.id)}
						class="cursor-pointer px-3 py-1 text-xs font-semibold transition-colors"
						style="border-radius: calc(var(--fe-radius-btn) - 2px); {theme === item.id
							? 'background-color: var(--fe-primary); color: var(--fe-primary-fg);'
							: 'color: var(--fe-ink-muted);'}"
					>
						{item.shortName}
					</button>
				{/each}
			</div>

			<!-- Subtle Geometry Controls -->
			<div class="hidden items-center gap-4 text-xs md:flex" style="color: var(--fe-ink-muted);">
				<label class="flex items-center gap-1.5">
					<span>Corners</span>
					<select
						bind:value={radius}
						class="border px-2 py-1 text-xs font-medium"
						style="background: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: 4px;"
					>
						<option value="crisp">Crisp (4px)</option>
						<option value="subtle">Subtle (10px)</option>
						<option value="soft">Soft (16px)</option>
					</select>
				</label>
				<label class="flex items-center gap-1.5">
					<span>Surfaces</span>
					<select
						bind:value={surface}
						class="border px-2 py-1 text-xs font-medium"
						style="background: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: 4px;"
					>
						<option value="flat">Flat Tint</option>
						<option value="hairline">Hairline</option>
						<option value="elevated">Soft Lift</option>
					</select>
				</label>
			</div>
		</div>
	</div>

	<!-- CLEAN EDITORIAL-MODERN NAVIGATION -->
	<header class="border-b" style="border-color: var(--fe-border);">
		<div class="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
			<a href="/" class="flex items-baseline gap-2">
				<span class="fe-display text-xl font-bold tracking-tight" style="color: var(--fe-ink);">
					Fussy Eater
				</span>
				<span class="text-xs font-semibold tracking-wider uppercase" style="color: var(--fe-accent);">
					Club
				</span>
			</a>

			<nav class="hidden items-center gap-7 text-sm font-medium md:flex" style="color: var(--fe-ink-muted);">
				<a href="#recipes-preview" style="color: var(--fe-ink);">Recipes</a>
				<a href="#planner-preview" class="hover:underline">Planner</a>
				<a href="#planner-preview" class="hover:underline">Shopping</a>
				<a href="#palette-spec" class="hover:underline">Household</a>
			</nav>

			<div class="flex items-center gap-4 text-sm">
				<button
					type="button"
					class="cursor-pointer font-medium hover:underline"
					style="color: var(--fe-ink-muted);"
				>
					Log in
				</button>
				<button type="button" class="fe-btn-primary cursor-pointer px-4 py-2 text-sm font-semibold">
					Start household
				</button>
			</div>
		</div>
	</header>

	<main class="mx-auto max-w-6xl px-5 sm:px-8">
		<!-- 1. FRESH, UNCLUTTERED HERO (NO SAAS BADGES OR CHECKLIST CLICHÉS) -->
		<section class="grid items-center gap-12 py-14 lg:grid-cols-12 lg:py-20">
			<div class="space-y-6 lg:col-span-6">
				<p class="text-xs font-semibold tracking-[0.14em] uppercase" style="color: var(--fe-secondary);">
					Allergy-aware &amp; sensory-friendly meal planning
				</p>

				<h1 class="fe-display text-4xl leading-[1.12] font-bold sm:text-5xl">
					Meal planning for tables with different rules.
				</h1>

				<p class="max-w-lg text-lg leading-relaxed" style="color: var(--fe-ink-muted);">
					Keep one shared recipe box for your household, track every allergy, texture limit, and safe food, and turn the week’s dinners into a calm shopping list.
				</p>

				<div class="flex flex-wrap items-center gap-5 pt-2">
					<a
						href="#recipes-preview"
						class="fe-btn-primary inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold"
					>
						Browse recipes
						<ArrowRight class="h-4 w-4" />
					</a>
					<a
						href="#planner-preview"
						class="text-sm font-semibold underline underline-offset-4 hover:opacity-80"
						style="color: var(--fe-ink);"
					>
						View weekly planner
					</a>
				</div>
			</div>

			<!-- Grounded "Tonight's Table" Sheet -->
			{#if heroFeature}
				<div class="lg:col-span-6">
					<div class="fe-surface overflow-hidden">
						<div
							class="flex items-center justify-between border-b px-5 py-3 text-xs font-medium"
							style="background-color: var(--fe-bg-subtle); border-color: var(--fe-border); color: var(--fe-ink-muted);"
						>
							<span>Tonight’s dinner · The Demo Kitchen</span>
							<span class="fe-mono">{heroFeature.recipe.prepMins + heroFeature.recipe.cookMins} min</span>
						</div>

						<div class="grid sm:grid-cols-5">
							<div class="sm:col-span-2">
								<RecipePlaceholderArt
									theme={heroFeature.recipe.placeholderTheme}
									variant={theme}
									class="h-44 w-full object-cover sm:h-full"
								/>
							</div>

							<div class="flex flex-col justify-between space-y-4 p-5 sm:col-span-3">
								<div>
									<h2 class="fe-display text-xl font-bold leading-snug">
										{heroFeature.recipe.title}
									</h2>
									<p class="mt-1.5 text-sm leading-relaxed" style="color: var(--fe-ink-muted);">
										{heroFeature.recipe.summary}
									</p>
								</div>

								<div class="space-y-3 border-t pt-3.5" style="border-color: var(--fe-border);">
									<p class="text-xs font-semibold tracking-wide uppercase" style="color: var(--fe-ink-muted);">
										Household check
									</p>
									<CompatibilityStrip compatibility={heroFeature.compatibility} showDetails={true} />
								</div>

								{#if heroFeature.recipe.steps[0]?.fussyEaterTip}
									<p
										class="border-l-2 pl-3 text-xs leading-relaxed"
										style="border-color: var(--fe-accent); color: var(--fe-ink-muted);"
									>
										<strong style="color: var(--fe-ink);">Kitchen tweak:</strong>
										{heroFeature.recipe.steps[0].fussyEaterTip}
									</p>
								{/if}
							</div>
						</div>
					</div>
				</div>
			{/if}
		</section>

		<!-- 2. RECIPES & LIVE SENSORY FILTERING -->
		<section id="recipes-preview" class="border-t py-14" style="border-color: var(--fe-border);">
			<div class="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
				<div class="space-y-1">
					<h2 class="fe-display text-2xl font-bold sm:text-3xl">Recipe box</h2>
					<p class="text-sm" style="color: var(--fe-ink-muted);">
						Toggle who is eating tonight to see allergies and texture notes update live.
					</p>
				</div>

				<!-- Clean Monogram Eater Switcher (no emojis) -->
				<div class="flex flex-wrap items-center gap-2">
					<span class="mr-1 text-xs font-semibold tracking-wide uppercase" style="color: var(--fe-ink-muted);">
						At the table
					</span>
					{#each data.eaters as eater (eater.id)}
						{@const active = activeEaterIds.includes(eater.id)}
						<button
							type="button"
							onclick={() => toggleEater(eater.id)}
							class="fe-pill inline-flex cursor-pointer items-center gap-2 border px-3 py-1.5 text-xs font-semibold transition-colors"
							style={active
								? 'background-color: var(--fe-primary); color: var(--fe-primary-fg); border-color: var(--fe-primary);'
								: 'background-color: var(--fe-surface); color: var(--fe-ink-muted); border-color: var(--fe-border);'}
						>
							<span
								class="inline-flex h-4.5 w-4.5 items-center justify-center rounded-full text-[11px] font-bold"
								style={active
									? 'background-color: rgb(255 255 255 / 0.22); color: #ffffff;'
									: 'background-color: var(--fe-bg-subtle); color: var(--fe-ink);'}
							>
								{eater.name.charAt(0)}
							</span>
							<span>{eater.name}</span>
						</button>
					{/each}
				</div>
			</div>

			<!-- Flat Integrated Filter Bar -->
			<div
				class="mt-7 flex flex-col gap-3 border-y py-4 lg:flex-row lg:items-center lg:justify-between"
				style="border-color: var(--fe-border);"
			>
				<div class="relative w-full lg:max-w-sm">
					<Search
						class="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
						style="color: var(--fe-ink-muted);"
					/>
					<input
						type="search"
						bind:value={searchQuery}
						placeholder="Search dishes or ingredients..."
						class="w-full border py-2 pr-3 pl-9 text-sm outline-none"
						style="background-color: var(--fe-surface); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
					/>
				</div>

				<div class="flex flex-wrap items-center gap-2">
					<button
						type="button"
						onclick={() => (fitsEveryoneOnly = !fitsEveryoneOnly)}
						class="fe-pill inline-flex cursor-pointer items-center gap-1.5 border px-3 py-1.5 text-xs font-semibold transition-colors"
						style={fitsEveryoneOnly
							? 'background-color: var(--fe-safe-bg); color: var(--fe-safe-fg); border-color: var(--fe-safe-border);'
							: 'background-color: var(--fe-surface); color: var(--fe-ink); border-color: var(--fe-border);'}
					>
						{#if fitsEveryoneOnly}
							<Check class="h-3.5 w-3.5" />
						{/if}
						Fits everyone
					</button>

					<button
						type="button"
						onclick={() => (dairyFreeOnly = !dairyFreeOnly)}
						class="fe-pill cursor-pointer border px-3 py-1.5 text-xs font-semibold transition-colors"
						style={dairyFreeOnly
							? 'background-color: var(--fe-accent); color: var(--fe-accent-fg); border-color: var(--fe-accent);'
							: 'background-color: var(--fe-surface); color: var(--fe-ink); border-color: var(--fe-border);'}
					>
						Dairy-free
					</button>

					{#each ['smooth', 'crunchy', 'soft'] as tex (tex)}
						<button
							type="button"
							onclick={() => (textureFilter = textureFilter === tex ? null : tex)}
							class="fe-pill cursor-pointer border px-3 py-1.5 text-xs font-medium capitalize transition-colors"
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
						class="fe-pill cursor-pointer border px-3 py-1.5 text-xs font-medium transition-colors"
						style={separatedOnly
							? 'background-color: var(--fe-secondary); color: var(--fe-secondary-fg); border-color: var(--fe-secondary);'
							: 'background-color: var(--fe-surface); color: var(--fe-ink); border-color: var(--fe-border);'}
					>
						Separated
					</button>

					<button
						type="button"
						onclick={() => (quickOnly = !quickOnly)}
						class="fe-pill fe-mono cursor-pointer border px-3 py-1.5 text-xs font-medium transition-colors"
						style={quickOnly
							? 'background-color: var(--fe-secondary); color: var(--fe-secondary-fg); border-color: var(--fe-secondary);'
							: 'background-color: var(--fe-surface); color: var(--fe-ink); border-color: var(--fe-border);'}
					>
						&le; 25 min
					</button>

					{#if hasActiveFilters}
						<button
							type="button"
							onclick={clearFilters}
							class="ml-1 inline-flex cursor-pointer items-center gap-1 text-xs font-semibold underline"
							style="color: var(--fe-accent);"
						>
							<X class="h-3.5 w-3.5" />
							Reset
						</button>
					{/if}
				</div>
			</div>

			<!-- Recipe Grid -->
			{#if filteredRecipes.length === 0}
				<div class="fe-surface mt-8 p-10 text-center">
					<p class="fe-display text-lg font-bold">No recipes match those filters</p>
					<p class="mt-1 text-sm" style="color: var(--fe-ink-muted);">
						Try turning off a texture filter or clearing your search.
					</p>
					<button
						type="button"
						onclick={clearFilters}
						class="fe-btn-primary mt-4 cursor-pointer px-4 py-2 text-sm font-semibold"
					>
						Show all recipes
					</button>
				</div>
			{:else}
				<div class="mt-8 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
					{#each filteredRecipes as { recipe, compatibility } (recipe.id)}
						<article class="fe-surface fe-surface-interactive flex flex-col overflow-hidden">
							<button
								type="button"
								onclick={() => openRecipe(recipe)}
								class="block w-full cursor-pointer text-left"
							>
								<RecipePlaceholderArt
									theme={recipe.placeholderTheme}
									variant={theme}
									class="h-44 w-full object-cover"
								/>
							</button>

							<div class="flex flex-1 flex-col justify-between gap-4 p-5">
								<div>
									<div
										class="flex items-center justify-between gap-2 text-xs font-medium"
										style="color: var(--fe-ink-muted);"
									>
										<span class="capitalize">
											{recipe.textures.join(' · ')} &middot; {recipe.servingTemp}
										</span>
										<span class="fe-mono inline-flex shrink-0 items-center gap-1">
											<Clock class="h-3.5 w-3.5" />
											{recipe.prepMins + recipe.cookMins}m
										</span>
									</div>

									<button
										type="button"
										onclick={() => openRecipe(recipe)}
										class="fe-display mt-2 block cursor-pointer text-left text-lg leading-snug font-bold hover:underline"
									>
										{recipe.title}
									</button>

									<p class="mt-1.5 line-clamp-2 text-sm leading-relaxed" style="color: var(--fe-ink-muted);">
										{recipe.summary}
									</p>
								</div>

								<div class="space-y-3 border-t pt-3.5" style="border-color: var(--fe-border);">
									<CompatibilityStrip {compatibility} compact={true} />
									<div class="flex items-center justify-between text-xs">
										<button
											type="button"
											onclick={() => openRecipe(recipe)}
											class="cursor-pointer font-semibold hover:underline"
											style="color: var(--fe-primary);"
										>
											Open recipe &amp; scaler
										</button>
										{#if recipe.isSeparatedFriendly}
											<span style="color: var(--fe-secondary);">Can serve separated</span>
										{/if}
									</div>
								</div>
							</div>
						</article>
					{/each}
				</div>
			{/if}
		</section>

		<!-- 3. ARCHITECTURAL WEEKLY PLANNER & SHOPPING SHEET -->
		<section id="planner-preview" class="border-t py-14" style="border-color: var(--fe-border);">
			<div class="grid gap-12 lg:grid-cols-12">
				<!-- Clean Hairline Weekly Schedule -->
				<div class="lg:col-span-7">
					<div class="flex items-baseline justify-between pb-4">
						<div>
							<h2 class="fe-display text-2xl font-bold">This week’s dinners</h2>
							<p class="mt-0.5 text-sm" style="color: var(--fe-ink-muted);">
								Plan recipes alongside real-life leftovers or eating out.
							</p>
						</div>
						<span class="fe-mono text-xs font-medium" style="color: var(--fe-ink-muted);">
							Mon 11 – Fri 15
						</span>
					</div>

					<div class="fe-surface divide-y" style="border-color: var(--fe-border);">
						{#each weekPlan as slot (slot.day)}
							<div
								class="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
								style="border-color: var(--fe-border);"
							>
								<div class="flex items-center gap-4">
									<div class="fe-mono w-11 shrink-0 text-xs">
										<div class="font-semibold uppercase" style="color: var(--fe-ink-muted);">{slot.day}</div>
										<div class="text-base font-bold" style="color: var(--fe-ink);">{slot.date}</div>
									</div>

									<div>
										{#if slot.item}
											<button
												type="button"
												onclick={() => slot.item && openRecipe(slot.item.recipe)}
												class="fe-display cursor-pointer text-left text-base font-bold hover:underline"
											>
												{slot.item.recipe.title}
											</button>
											<p class="fe-mono text-xs" style="color: var(--fe-ink-muted);">
												{slot.item.recipe.prepMins + slot.item.recipe.cookMins} min · {slot.item.recipe.servings} servings
											</p>
										{:else}
											<p class="text-base font-medium italic" style="color: var(--fe-ink-muted);">
												{slot.custom}
											</p>
											<p class="text-xs" style="color: var(--fe-ink-muted);">Custom note</p>
										{/if}
									</div>
								</div>

								{#if slot.item}
									<CompatibilityStrip compatibility={slot.item.compatibility} compact={true} />
								{/if}
							</div>
						{/each}
					</div>
				</div>

				<!-- Crisp Shopping Sheet -->
				<div class="lg:col-span-5">
					<div class="flex items-baseline justify-between pb-4">
						<div>
							<h2 class="fe-display text-2xl font-bold">Shopping list</h2>
							<p class="mt-0.5 text-sm" style="color: var(--fe-ink-muted);">
								Merged across planned meals. Tap items to check off.
							</p>
						</div>
						<span class="fe-mono text-xs font-semibold" style="color: var(--fe-secondary);">
							{checkedGroceryIds.length}/{sampleGroceries.length}
						</span>
					</div>

					<div class="fe-surface divide-y" style="border-color: var(--fe-border);">
						{#each sampleGroceries as item (item.id)}
							{@const checked = checkedGroceryIds.includes(item.id)}
							<button
								type="button"
								onclick={() => toggleGrocery(item.id)}
								class="flex w-full cursor-pointer items-start justify-between gap-3 px-4 py-3.5 text-left transition-opacity"
								style="border-color: var(--fe-border); opacity: {checked ? 0.5 : 1};"
							>
								<div class="flex items-start gap-3">
									<span
										class="mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center border"
										style="border-radius: 4px; {checked
											? 'background-color: var(--fe-secondary); border-color: var(--fe-secondary); color: var(--fe-secondary-fg);'
											: 'border-color: var(--fe-border-strong); background-color: var(--fe-surface);'}"
									>
										{#if checked}
											<Check class="h-3 w-3" strokeWidth={3} />
										{/if}
									</span>
									<div>
										<p class="text-sm font-semibold {checked ? 'line-through' : ''}">
											{item.label}
										</p>
										<p class="text-xs" style="color: var(--fe-ink-muted);">
											{item.aisle} · {item.sources}
										</p>
										{#if item.allergen}
											<span
												class="fe-pill mt-1 inline-block border px-2 py-0.5 text-[11px] font-semibold"
												style="background-color: var(--fe-allergy-bg); color: var(--fe-allergy-fg); border-color: var(--fe-allergy-border);"
											>
												{item.allergen}
											</span>
										{/if}
									</div>
								</div>
								<span class="fe-mono shrink-0 text-xs font-medium" style="color: var(--fe-ink-muted);">
									{item.qty}
								</span>
							</button>
						{/each}
					</div>
				</div>
			</div>
		</section>

		<!-- 4. SUMMER SEASON PALETTE & ATKINSON HYPERLEGIBLE SPECIMEN -->
		<section id="palette-spec" class="border-t py-14" style="border-color: var(--fe-border);">
			<div class="grid gap-8 lg:grid-cols-12">
				<div class="space-y-2 lg:col-span-5">
					<p class="text-xs font-semibold tracking-wider uppercase" style="color: var(--fe-accent);">
						Seasonal Palette · {themeMeta.season}
					</p>
					<h2 class="fe-display text-2xl font-bold">{themeMeta.name}</h2>
					<p class="text-sm leading-relaxed" style="color: var(--fe-ink-muted);">
						{themeMeta.description}
					</p>
					<div class="pt-3 text-sm" style="color: var(--fe-ink-muted);">
						<p class="font-semibold" style="color: var(--fe-ink);">Atkinson Hyperlegible Next specimen:</p>
						<p class="mt-1">
							Distinct characters (<span class="font-bold" style="color: var(--fe-ink);">Il1 · O0 · 1½ cups · 200°C</span>) designed by the Braille Institute for effortless reading on phones and kitchen screens.
						</p>
					</div>
				</div>

				<div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:col-span-7">
					{#each themeMeta.swatches as swatch (swatch.label)}
						<div
							class="flex flex-col justify-between border p-4"
							style="background-color: {swatch.bg}; color: {swatch.fg}; border-color: var(--fe-border); border-radius: var(--fe-radius-card);"
						>
							<span class="text-sm font-bold">{swatch.label}</span>
							<span class="fe-mono mt-4 text-xs opacity-85">{swatch.hex}</span>
						</div>
					{/each}
				</div>
			</div>
		</section>
	</main>

	<!-- FOOTER -->
	<footer class="mt-8 border-t py-10" style="border-color: var(--fe-border);">
		<div class="mx-auto flex max-w-6xl flex-col justify-between gap-4 px-5 text-sm sm:flex-row sm:items-center sm:px-8">
			<div class="flex items-baseline gap-2">
				<span class="font-bold">Fussy Eater Club</span>
				<span class="text-xs" style="color: var(--fe-ink-muted);">
					Allergy-aware, sensory-friendly meal planning
				</span>
			</div>
			<div class="flex gap-6 text-xs font-medium" style="color: var(--fe-ink-muted);">
				<a href="/" class="hover:underline">Home</a>
				<a href="/design-lab" class="hover:underline">Design Lab</a>
				<span>Cloudflare Workers · D1 · R2</span>
			</div>
		</div>
	</footer>

	<!-- RECIPE QUICK-PEEK MODAL WITH LIVE FRACTION SCALER -->
	{#if selectedRecipe && selectedCompatibility}
		<div
			class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
			role="dialog"
			aria-modal="true"
			aria-label={selectedRecipe.title}
		>
			<div
				class="max-h-[90vh] w-full max-w-2xl overflow-y-auto border p-6 sm:p-7"
				style="background-color: var(--fe-surface); border-color: var(--fe-border); border-radius: var(--fe-radius-card);"
			>
				<div class="flex items-start justify-between gap-4">
					<div>
						<span class="fe-mono text-xs" style="color: var(--fe-ink-muted);">
							Prep {selectedRecipe.prepMins}m · Cook {selectedRecipe.cookMins}m · Served {selectedRecipe.servingTemp}
						</span>
						<h3 class="fe-display mt-1 text-2xl font-bold">{selectedRecipe.title}</h3>
					</div>
					<button
						type="button"
						onclick={() => (selectedRecipe = null)}
						class="fe-btn-secondary cursor-pointer p-2"
						aria-label="Close recipe preview"
					>
						<X class="h-4 w-4" />
					</button>
				</div>

				<div
					class="mt-4 border p-4"
					style="background-color: var(--fe-bg); border-color: var(--fe-border); border-radius: var(--fe-radius-btn);"
				>
					<CompatibilityStrip compatibility={selectedCompatibility} showDetails={true} />
				</div>

				<div
					class="mt-6 flex flex-wrap items-center justify-between gap-3 border-b pb-3"
					style="border-color: var(--fe-border);"
				>
					<h4 class="text-lg font-bold">Ingredients</h4>
					<div class="flex items-center gap-2.5">
						<span class="text-xs font-medium" style="color: var(--fe-ink-muted);">Servings</span>
						<div
							class="inline-flex items-center border"
							style="border-color: var(--fe-border-strong); border-radius: var(--fe-radius-btn);"
						>
							<button
								type="button"
								onclick={() => (scaledServings = Math.max(1, scaledServings - 1))}
								class="cursor-pointer px-2.5 py-1.5"
								aria-label="Decrease servings"
							>
								<Minus class="h-3.5 w-3.5" />
							</button>
							<span class="fe-mono min-w-8 text-center text-sm font-bold">{scaledServings}</span>
							<button
								type="button"
								onclick={() => (scaledServings = Math.min(16, scaledServings + 1))}
								class="cursor-pointer px-2.5 py-1.5"
								aria-label="Increase servings"
							>
								<Plus class="h-3.5 w-3.5" />
							</button>
						</div>
					</div>
				</div>

				<ul class="mt-3 divide-y text-sm" style="border-color: var(--fe-border);">
					{#each selectedRecipe.ingredients as ing (ing.rawName)}
						{@const factor = scaledServings / selectedRecipe.servings}
						<li
							class="flex items-baseline justify-between gap-3 py-2.5"
							style="border-color: var(--fe-border);"
						>
							<span>
								<strong class="font-semibold">{ing.rawName}</strong>
								{#if ing.prepNote}
									<span style="color: var(--fe-ink-muted);">, {ing.prepNote}</span>
								{/if}
								{#if ing.isOptional}
									<span class="ml-1 text-xs italic" style="color: var(--fe-ink-muted);">(optional)</span>
								{/if}
							</span>
							<span class="fe-mono shrink-0 text-sm font-semibold" style="color: var(--fe-primary);">
								{formatScaledQuantity(ing.quantity, factor)} {ing.unit}
							</span>
						</li>
					{/each}
				</ul>

				<h4 class="mt-6 text-lg font-bold">Method</h4>
				<ol class="mt-3 space-y-4">
					{#each selectedRecipe.steps as step (step.stepNumber)}
						<li class="space-y-2 text-sm">
							<div class="flex gap-3">
								<span
									class="fe-mono flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold"
									style="background-color: var(--fe-bg-subtle); color: var(--fe-ink);"
								>
									{step.stepNumber}
								</span>
								<p class="leading-relaxed">{step.instruction}</p>
							</div>
							{#if step.fussyEaterTip}
								<p
									class="ml-9 border-l-2 pl-3 text-xs leading-relaxed"
									style="border-color: var(--fe-accent); color: var(--fe-ink-muted);"
								>
									<strong style="color: var(--fe-ink);">Fussy-eater tweak:</strong>
									{step.fussyEaterTip}
								</p>
							{/if}
						</li>
					{/each}
				</ol>
			</div>
		</div>
	{/if}
</div>
