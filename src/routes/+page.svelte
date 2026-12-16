<script lang="ts">
	import type { PageData } from './$types';
	import { evaluateHouseholdCompatibility } from '#lib/domain/compatibility';
	import RecipePlaceholderArt from '#lib/components/RecipePlaceholderArt.svelte';
	import CompatibilityStrip from '#lib/components/CompatibilityStrip.svelte';
	import { ArrowRight, Clock } from '@lucide/svelte';

	let { data }: { data: PageData } = $props();

	const featuredCompatibility = $derived(
		data.featured
			? evaluateHouseholdCompatibility(
					{
						allergens: data.featured.allergens,
						textures: data.featured.textures,
						ingredients: data.featured.ingredients
					},
					data.eaters
				)
			: null
	);
</script>

<div class="mx-auto max-w-6xl px-5 sm:px-8">
	<!-- HERO -->
	<section class="grid items-center gap-12 py-14 lg:grid-cols-12 lg:py-20">
		<div class="space-y-6 lg:col-span-6">
			<p
				class="text-xs font-semibold tracking-[0.14em] uppercase"
				style="color: var(--fe-secondary);"
			>
				Allergy-aware &amp; sensory-friendly meal planning
			</p>

			<h1 class="fe-display text-4xl leading-[1.12] font-bold sm:text-5xl">
				Meal planning for tables with different rules.
			</h1>

			<p class="max-w-lg text-lg leading-relaxed" style="color: var(--fe-ink-muted);">
				Keep one shared recipe box for your household, track every allergy, texture limit, and safe
				food, and turn the week’s dinners into a calm shopping list.
			</p>

			<div class="flex flex-wrap items-center gap-5 pt-2">
				{#if data.user}
					<a
						href="/household"
						class="fe-btn-primary inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold"
					>
						Manage eater profiles
						<ArrowRight class="h-4 w-4" />
					</a>
					<a
						href="/recipes"
						class="text-sm font-semibold underline underline-offset-4 hover:opacity-80"
						style="color: var(--fe-ink);"
					>
						Browse recipes
					</a>
				{:else}
					<a
						href="/register"
						class="fe-btn-primary inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold"
					>
						Start your household
						<ArrowRight class="h-4 w-4" />
					</a>
					<a
						href="/login"
						class="text-sm font-semibold underline underline-offset-4 hover:opacity-80"
						style="color: var(--fe-ink);"
					>
						Sign in to existing household
					</a>
				{/if}
			</div>
		</div>

		{#if data.featured && featuredCompatibility}
			<div class="lg:col-span-6">
				<div class="fe-surface overflow-hidden">
					<div
						class="flex items-center justify-between border-b px-5 py-3 text-xs font-medium"
						style="background-color: var(--fe-bg-subtle); border-color: var(--fe-border); color: var(--fe-ink-muted);"
					>
						<span>
							Tonight’s dinner · {data.activeHousehold ? data.activeHousehold.name : 'Sample Household'}
						</span>
						<span class="fe-mono">{data.featured.prepMins + data.featured.cookMins} min</span>
					</div>

					<div class="grid sm:grid-cols-5">
						<div class="sm:col-span-2">
							<RecipePlaceholderArt
								theme={data.featured.placeholderTheme}
								variant="soft-summer"
								class="h-44 w-full object-cover sm:h-full"
							/>
						</div>

						<div class="flex flex-col justify-between space-y-4 p-5 sm:col-span-3">
							<div>
								<a
									href="/recipes/{data.featured.slug}"
									class="fe-display block text-xl leading-snug font-bold hover:underline"
								>
									{data.featured.title}
								</a>
								<p class="mt-1.5 text-sm leading-relaxed" style="color: var(--fe-ink-muted);">
									{data.featured.summary}
								</p>
							</div>

							<div class="space-y-3 border-t pt-3.5" style="border-color: var(--fe-border);">
								<p
									class="text-xs font-semibold tracking-wide uppercase"
									style="color: var(--fe-ink-muted);"
								>
									Household check
								</p>
								{#if data.eaters.length > 0}
									<CompatibilityStrip compatibility={featuredCompatibility} showDetails={true} />
								{:else}
									<p class="text-sm" style="color: var(--fe-ink-muted);">
										Add eater profiles in <a href="/household" class="underline">Household</a> to see live
										compatibility here.
									</p>
								{/if}
							</div>

							{#if data.featured.steps[0]?.fussyEaterTip}
								<p
									class="border-l-2 pl-3 text-xs leading-relaxed"
									style="border-color: var(--fe-accent); color: var(--fe-ink-muted);"
								>
									<strong style="color: var(--fe-ink);">Kitchen tweak:</strong>
									{data.featured.steps[0].fussyEaterTip}
								</p>
							{/if}
						</div>
					</div>
				</div>
			</div>
		{/if}
	</section>

	<!-- LIVE FEATURED RECIPES FROM D1 -->
	<section class="border-t py-14" style="border-color: var(--fe-border);">
		<div class="mb-6 flex items-baseline justify-between gap-4">
			<div>
				<h2 class="fe-display text-2xl font-bold">From the recipe box</h2>
				<p class="mt-1 text-sm" style="color: var(--fe-ink-muted);">
					Real dishes from the shared library, scored against {data.activeHousehold
						? data.activeHousehold.name
						: 'a sample family table'}.
				</p>
			</div>
			<a
				href="/recipes"
				class="text-sm font-semibold underline underline-offset-4"
				style="color: var(--fe-primary);"
			>
				Browse all
			</a>
		</div>

		<div class="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
			{#each data.recipes as recipe (recipe.id)}
				{@const compatibility = evaluateHouseholdCompatibility(
					{
						allergens: recipe.allergens,
						textures: recipe.textures,
						ingredients: recipe.ingredients
					},
					data.eaters
				)}
					<article class="fe-surface fe-surface-interactive overflow-hidden">
						<a href="/recipes/{recipe.slug}" class="block">
							<RecipePlaceholderArt
								theme={recipe.placeholderTheme}
								variant="soft-summer"
								class="h-44 w-full object-cover"
							/>
						</a>
						<div class="space-y-3 p-5">
							<div class="flex items-start justify-between gap-2">
								<a
									href="/recipes/{recipe.slug}"
									class="fe-display text-lg leading-snug font-bold hover:underline"
								>
									{recipe.title}
								</a>
							<span
								class="fe-mono inline-flex shrink-0 items-center gap-1 text-xs"
								style="color: var(--fe-ink-muted);"
							>
								<Clock class="h-3.5 w-3.5" />
								{recipe.prepMins + recipe.cookMins}m
							</span>
						</div>
						<p class="line-clamp-2 text-sm leading-relaxed" style="color: var(--fe-ink-muted);">
							{recipe.summary}
						</p>
						{#if data.eaters.length > 0}
							<div class="border-t pt-3" style="border-color: var(--fe-border);">
								<CompatibilityStrip {compatibility} compact={true} />
							</div>
						{/if}
					</div>
				</article>
			{/each}
		</div>
	</section>
</div>
