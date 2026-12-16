<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData, PageData } from './$types';
	import { evaluateHouseholdCompatibility } from '#lib/domain/compatibility';
	import { formatScaledQuantity } from '#lib/domain/fractions';
	import RecipePlaceholderArt from '#lib/components/RecipePlaceholderArt.svelte';
	import CompatibilityStrip from '#lib/components/CompatibilityStrip.svelte';
	import {
		ArrowLeft,
		Clock,
		Heart,
		Minus,
		Plus,
		ChefHat,
		ExternalLink,
		Pencil,
		Trash2,
		X,
		Check,
		ChevronLeft,
		ChevronRight,
		Lock,
		ListChecks,
		Calendar,
		ShoppingBasket,
		BookOpen
	} from '@lucide/svelte';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let scaledServings = $state(4);
	$effect(() => {
		scaledServings = data.recipe.servings;
	});

	let checkedIngredients = $state<string[]>([]);
	function toggleIngredient(id: string) {
		checkedIngredients = checkedIngredients.includes(id)
			? checkedIngredients.filter((i) => i !== id)
			: [...checkedIngredients, id];
	}

	// Distraction-free Cooking Mode + Screen Wake Lock
	let cookingMode = $state(false);
	let currentStepIndex = $state(0);
	let showCookingIngredients = $state(false);
	let wakeLockActive = $state(false);

	$effect(() => {
		if (!cookingMode || typeof navigator === 'undefined' || !('wakeLock' in navigator)) {
			wakeLockActive = false;
			return;
		}
		let sentinel: WakeLockSentinel | null = null;
		let cancelled = false;

		navigator.wakeLock
			.request('screen')
			.then((s) => {
				if (cancelled) {
					s.release();
				} else {
					sentinel = s;
					wakeLockActive = true;
				}
			})
			.catch(() => {
				wakeLockActive = false;
			});

		return () => {
			cancelled = true;
			wakeLockActive = false;
			if (sentinel) sentinel.release().catch(() => {});
		};
	});

	function startCookingMode() {
		currentStepIndex = 0;
		showCookingIngredients = false;
		cookingMode = true;
	}

	const factor = $derived(scaledServings / Math.max(1, data.recipe.servings));
	const totalMins = $derived(data.recipe.prepMins + data.recipe.cookMins);

	const groupedIngredients = $derived.by(() => {
		const hasAnyGroup = data.recipe.ingredients.some((i) => i.groupName.trim().length > 0);
		if (!hasAnyGroup) {
			return [{ groupName: '', items: data.recipe.ingredients }];
		}
		const groups: Array<{ groupName: string; items: typeof data.recipe.ingredients }> = [];
		const indexByName = new Map<string, number>();
		for (const ing of data.recipe.ingredients) {
			const key = ing.groupName.trim() || 'Main ingredients';
			const existingIdx = indexByName.get(key);
			if (existingIdx !== undefined) {
				groups[existingIdx].items.push(ing);
			} else {
				indexByName.set(key, groups.length);
				groups.push({ groupName: key, items: [ing] });
			}
		}
		return groups;
	});

	const compatibility = $derived(
		evaluateHouseholdCompatibility(
			{
				allergens: data.recipe.allergens,
				textures: data.recipe.textures,
				ingredients: data.recipe.ingredients.map((i) => ({
					rawName: i.rawName,
					canonicalSlug: i.canonicalSlug,
					allergens: i.allergens,
					isOptional: i.isOptional
				}))
			},
			data.eaters
		)
	);

	let showPlanPicker = $state(false);
	let planDate = $state(new Date().toISOString().slice(0, 10));
	let planSlot = $state<'breakfast' | 'lunch' | 'dinner' | 'snack'>('dinner');

	const VERDICT_OPTIONS = [
		{ value: '', label: 'Not tried' },
		{ value: 'loved', label: 'Loved it' },
		{ value: 'ok', label: 'Ate fine' },
		{ value: 'tweak', label: 'Needs tweak' },
		{ value: 'nope', label: 'Not for them' }
	];
</script>

<svelte:head>
	<title>{data.recipe.title} — Fussy Eater Club</title>
</svelte:head>

<div class="mx-auto max-w-6xl px-5 py-8 sm:px-8">
	<!-- BACK LINK & ACTIONS BAR -->
	<div class="mb-6 flex flex-wrap items-center justify-between gap-3">
		<a
			href="/recipes"
			class="inline-flex items-center gap-1.5 text-sm font-semibold hover:underline"
			style="color: var(--fe-ink-muted);"
		>
			<ArrowLeft class="h-4 w-4" />
			All recipes
		</a>

		<div class="flex flex-wrap items-center gap-2">
			{#if data.user}
				<button
					type="button"
					onclick={() => (showPlanPicker = !showPlanPicker)}
					class="fe-btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
				>
					<Calendar class="h-3.5 w-3.5" />
					Add to plan
				</button>

				<form method="POST" action="?/addToShopping" use:enhance>
					<input type="hidden" name="servingsOverride" value={scaledServings} />
					<button
						type="submit"
						class="fe-btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
					>
						<ShoppingBasket class="h-3.5 w-3.5" />
						Add to list
					</button>
				</form>

				<form method="POST" action="?/toggleFavorite" use:enhance>
					<button
						type="submit"
						class="fe-btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
						style={data.recipe.householdNote?.isFavorite
							? 'background-color: var(--fe-accent-soft); border-color: var(--fe-allergy-border); color: var(--fe-accent);'
							: ''}
					>
						<Heart
							class="h-3.5 w-3.5 {data.recipe.householdNote?.isFavorite ? 'fill-current' : ''}"
						/>
						{data.recipe.householdNote?.isFavorite ? 'Favourited' : 'Favourite'}
					</button>
				</form>
			{/if}

			{#if data.recipe.sourceType === 'internal' && data.recipe.steps.length > 0}
				<button
					type="button"
					onclick={startCookingMode}
					class="fe-btn-primary inline-flex cursor-pointer items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold"
				>
					<ChefHat class="h-4 w-4" />
					Cooking mode
				</button>
			{/if}

			{#if data.canEdit}
				<a
					href="/recipes/{data.recipe.slug}/edit"
					class="fe-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
				>
					<Pencil class="h-3.5 w-3.5" />
					Edit
				</a>
				<form
					method="POST"
					action="?/deleteRecipe"
					onsubmit={(e) => {
						if (!confirm('Delete this recipe permanently?')) e.preventDefault();
					}}
				>
					<button
						type="submit"
						class="fe-btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
						style="color: var(--fe-allergy-fg);"
					>
						<Trash2 class="h-3.5 w-3.5" />
						Delete
					</button>
				</form>
			{/if}
		</div>
	</div>

	<!-- HERO HEADER -->
	{#if form?.addedToPlan}
		<div
			class="mb-5 flex items-center justify-between border px-4 py-2.5 text-xs font-semibold"
			style="background-color: var(--fe-safe-bg); border-color: var(--fe-safe-border); color: var(--fe-safe-fg); border-radius: var(--fe-radius-card);"
		>
			<span>Added to your meal plan for {form.addedToPlan}.</span>
			<a href="/planner" class="underline">Open planner &rarr;</a>
		</div>
	{/if}

	{#if form?.addedToShoppingCount !== undefined}
		<div
			class="mb-5 flex items-center justify-between border px-4 py-2.5 text-xs font-semibold"
			style="background-color: var(--fe-safe-bg); border-color: var(--fe-safe-border); color: var(--fe-safe-fg); border-radius: var(--fe-radius-card);"
		>
			<span>Added {form.addedToShoppingCount} ingredients ({scaledServings} servings) to your shopping list.</span>
			<a href="/shopping" class="underline">Open shopping list &rarr;</a>
		</div>
	{/if}

	{#if showPlanPicker && data.user}
		<form
			method="POST"
			action="?/addToPlan"
			use:enhance={() => {
				return async ({ update }) => {
					showPlanPicker = false;
					await update();
				};
			}}
			class="fe-surface mb-6 flex flex-wrap items-end gap-3 p-4"
		>
			<input type="hidden" name="servingsOverride" value={scaledServings} />
			<div class="space-y-1">
				<label for="quick-plan-date" class="block text-xs font-semibold">Date</label>
				<input
					id="quick-plan-date"
					name="planDate"
					type="date"
					required
					bind:value={planDate}
					class="fe-mono border px-3 py-1.5 text-xs"
					style="background-color: var(--fe-bg); border-color: var(--fe-border); border-radius: var(--fe-radius-btn);"
				/>
			</div>
			<div class="space-y-1">
				<label for="quick-plan-slot" class="block text-xs font-semibold">Meal</label>
				<select
					id="quick-plan-slot"
					name="mealSlot"
					bind:value={planSlot}
					class="border px-3 py-1.5 text-xs capitalize"
					style="background-color: var(--fe-bg); border-color: var(--fe-border); border-radius: var(--fe-radius-btn);"
				>
					<option value="breakfast">Breakfast</option>
					<option value="lunch">Lunch</option>
					<option value="dinner">Dinner</option>
					<option value="snack">Snack</option>
				</select>
			</div>
			<button type="submit" class="fe-btn-primary cursor-pointer px-4 py-1.5 text-xs font-semibold">
				Schedule ({scaledServings} servings)
			</button>
		</form>
	{/if}

	<div class="grid gap-8 border-b pb-10 lg:grid-cols-12" style="border-color: var(--fe-border);">
		<div class="lg:col-span-5">
			<div class="fe-surface overflow-hidden">
				{#if data.recipe.imageUrl}
					<img
						src={data.recipe.imageUrl}
						alt={data.recipe.title}
						class="h-64 w-full object-cover sm:h-72"
					/>
				{:else}
					<RecipePlaceholderArt
						theme={data.recipe.placeholderTheme}
						variant="soft-summer"
						class="h-64 w-full object-cover sm:h-72"
					/>
				{/if}
			</div>
		</div>

		<div class="flex flex-col justify-between space-y-5 lg:col-span-7">
			<div class="space-y-3">
				<div class="flex flex-wrap items-center gap-2 text-xs font-semibold">
					{#if data.recipe.visibility === 'household'}
						<span
							class="fe-pill inline-flex items-center gap-1 border px-2.5 py-0.5"
							style="background-color: var(--fe-bg-subtle); border-color: var(--fe-border); color: var(--fe-ink);"
						>
							<Lock class="h-3 w-3" />
							Household only
						</span>
					{/if}
					{#if data.recipe.sourceType === 'external'}
						<span
							class="fe-pill inline-flex items-center gap-1 border px-2.5 py-0.5"
							style="background-color: var(--fe-bg-subtle); border-color: var(--fe-border); color: var(--fe-ink);"
						>
							{#if data.recipe.sourceReference?.bookTitle && !data.recipe.sourceUrl}
								<BookOpen class="h-3 w-3" />
								Cookbook reference
							{:else}
								<ExternalLink class="h-3 w-3" />
								External recipe
							{/if}
						</span>
					{/if}
					{#if data.recipe.isSeparatedFriendly}
						<span
							class="fe-pill border px-2.5 py-0.5"
							style="background-color: var(--fe-secondary-soft); border-color: var(--fe-safe-border); color: var(--fe-secondary);"
						>
							Can serve separated
						</span>
					{/if}
				</div>

				<h1 class="fe-display text-3xl leading-tight font-bold sm:text-4xl">
					{data.recipe.title}
				</h1>

				{#if data.recipe.summary}
					<p class="text-base leading-relaxed" style="color: var(--fe-ink-muted);">
						{data.recipe.summary}
					</p>
				{/if}

				<!-- Key Metrics Strip -->
				<div
					class="grid grid-cols-2 gap-3 border-y py-3.5 text-xs sm:grid-cols-4"
					style="border-color: var(--fe-border);"
				>
					<div>
						<span class="block uppercase" style="color: var(--fe-ink-muted);">Total time</span>
						<span class="fe-mono mt-0.5 inline-flex items-center gap-1 text-sm font-bold">
							<Clock class="h-3.5 w-3.5" />
							{totalMins} min
						</span>
					</div>
					<div>
						<span class="block uppercase" style="color: var(--fe-ink-muted);">Prep / Cook</span>
						<span class="fe-mono mt-0.5 block text-sm font-bold">
							{data.recipe.prepMins}m / {data.recipe.cookMins}m
						</span>
					</div>
					<div>
						<span class="block uppercase" style="color: var(--fe-ink-muted);">
							{data.recipe.yieldText ? 'Yield' : 'Temperature'}
						</span>
						<span class="mt-0.5 block text-sm font-bold {data.recipe.yieldText ? '' : 'capitalize'}">
							{data.recipe.yieldText || data.recipe.servingTemp}
						</span>
					</div>
					<div>
						<span class="block uppercase" style="color: var(--fe-ink-muted);">Texture</span>
						<span class="mt-0.5 block text-sm font-bold capitalize">
							{data.recipe.textures.length > 0 ? data.recipe.textures.join(', ') : 'Standard'}
						</span>
					</div>
				</div>

				<!-- Clickable Tags -->
				{#if data.recipe.tags.length > 0}
					<div class="flex flex-wrap gap-1.5">
						{#each data.recipe.tags as tag (tag.id)}
							<a
								href="/recipes?tag={encodeURIComponent(tag.slug)}"
								class="fe-pill border px-2.5 py-0.5 text-xs font-medium transition-colors hover:opacity-80"
								style="background-color: var(--fe-surface); border-color: var(--fe-border); color: var(--fe-ink-muted);"
							>
								#{tag.label}
							</a>
						{/each}
					</div>
				{/if}
			</div>

			<!-- Household Compatibility Box -->
			<div
				class="border p-4"
				style="background-color: var(--fe-surface); border-color: var(--fe-border); border-radius: var(--fe-radius-card);"
			>
				<p
					class="mb-2 text-xs font-semibold tracking-wide uppercase"
					style="color: var(--fe-ink-muted);"
				>
					Household compatibility
				</p>
				{#if data.eaters.length > 0}
					<CompatibilityStrip {compatibility} showDetails={true} />
				{:else if data.user}
					<p class="text-sm" style="color: var(--fe-ink-muted);">
						Add eater profiles in
						<a href="/household" class="font-semibold underline" style="color: var(--fe-primary);">
							Household
						</a>
						to see instant allergy &amp; texture checks here.
					</p>
				{:else}
					<p class="text-sm" style="color: var(--fe-ink-muted);">
						<a
							href="/login?next={encodeURIComponent(`/recipes/${data.recipe.slug}`)}"
							class="font-semibold underline"
							style="color: var(--fe-primary);"
						>
							Sign in
						</a>
						to check this recipe against your household’s allergies and dislikes.
						{#if data.recipe.allergens.length > 0}
							<span class="mt-1 block text-xs">
								Listed allergens: <strong class="capitalize">{data.recipe.allergens.join(', ')}</strong>
							</span>
						{/if}
					</p>
				{/if}
			</div>
		</div>
	</div>

	<!-- BODY: INGREDIENTS + METHOD + PRIVATE HOUSEHOLD NOTES -->
	<div class="mt-10 grid gap-10 lg:grid-cols-12">
		<!-- INGREDIENTS & SMART FRACTION SCALER (5 cols) -->
		<section class="space-y-6 lg:col-span-5">
			<div class="fe-surface p-6">
				<div class="flex flex-wrap items-center justify-between gap-3 border-b pb-4" style="border-color: var(--fe-border);">
					<h2 class="fe-display text-xl font-bold">Ingredients</h2>

					<div class="flex items-center gap-2">
						<!-- Quick multiplier pills -->
						<div class="flex items-center gap-1">
							{#each [0.5, 1, 2] as mult (mult)}
								{@const target = Math.max(1, Math.round(data.recipe.servings * mult))}
								<button
									type="button"
									onclick={() => (scaledServings = target)}
									class="fe-mono cursor-pointer border px-2 py-1 text-xs font-semibold"
									style="border-radius: var(--fe-radius-btn); {scaledServings === target
										? 'background-color: var(--fe-primary); color: var(--fe-primary-fg); border-color: var(--fe-primary);'
										: 'background-color: var(--fe-bg); color: var(--fe-ink-muted); border-color: var(--fe-border);'}"
								>
									{mult === 0.5 ? '½×' : `${mult}×`}
								</button>
							{/each}
						</div>

						<!-- Fine +/- stepper -->
						<div
							class="inline-flex items-center border"
							style="border-color: var(--fe-border-strong); border-radius: var(--fe-radius-btn);"
						>
							<button
								type="button"
								onclick={() => (scaledServings = Math.max(1, scaledServings - 1))}
								class="cursor-pointer px-2 py-1"
								aria-label="Decrease servings"
							>
								<Minus class="h-3.5 w-3.5" />
							</button>
							<span class="fe-mono min-w-8 text-center text-xs font-bold">{scaledServings}</span>
							<button
								type="button"
								onclick={() => (scaledServings = Math.min(24, scaledServings + 1))}
								class="cursor-pointer px-2 py-1"
								aria-label="Increase servings"
							>
								<Plus class="h-3.5 w-3.5" />
							</button>
						</div>
					</div>
				</div>

				{#if data.recipe.ingredients.length === 0}
					<p class="mt-4 text-sm" style="color: var(--fe-ink-muted);">
						No ingredients listed yet.
					</p>
				{:else}
					<div class="mt-3 space-y-5">
						{#each groupedIngredients as grp (grp.groupName || 'ungrouped')}
							<div>
								{#if grp.groupName}
									<h3
										class="mb-1.5 border-b pb-1 text-xs font-bold tracking-wider uppercase"
										style="color: var(--fe-secondary); border-color: var(--fe-border);"
									>
										{grp.groupName}
									</h3>
								{/if}
								<ul class="divide-y text-sm" style="border-color: var(--fe-border);">
									{#each grp.items as ing (ing.id)}
										{@const checked = checkedIngredients.includes(ing.id)}
										<li class="py-2.5" style="border-color: var(--fe-border);">
											<button
												type="button"
												onclick={() => toggleIngredient(ing.id)}
												class="flex w-full cursor-pointer items-baseline justify-between gap-3 text-left transition-opacity"
												style="opacity: {checked ? 0.5 : 1};"
											>
												<span class="flex items-start gap-2.5">
													<span
														class="mt-1 flex h-4 w-4 shrink-0 items-center justify-center border"
														style="border-radius: 3px; {checked
															? 'background-color: var(--fe-secondary); border-color: var(--fe-secondary); color: var(--fe-secondary-fg);'
															: 'border-color: var(--fe-border-strong);'}"
													>
														{#if checked}
															<Check class="h-3 w-3" strokeWidth={3} />
														{/if}
													</span>
													<span class={checked ? 'line-through' : ''}>
														<strong class="font-semibold">{ing.rawName}</strong>{#if ing.prepNote}<span
																style="color: var(--fe-ink-muted);">, {ing.prepNote}</span
															>{/if}{#if ing.isOptional}
															<span class="ml-1 text-xs italic" style="color: var(--fe-ink-muted);">
																(optional)
															</span>
														{/if}
													</span>
												</span>

												{#if ing.quantity !== null || ing.unit}
													<span
														class="fe-mono shrink-0 text-sm font-semibold"
														style="color: var(--fe-primary);"
													>
														{formatScaledQuantity(ing.quantity, factor)} {ing.unit}
													</span>
												{/if}
											</button>
										</li>
									{/each}
								</ul>
							</div>
						{/each}
					</div>
				{/if}
			</div>

			<!-- PRIVATE FAMILY NOTES & EATER VERDICTS -->
			{#if data.user}
				<form method="POST" action="?/saveNotes" use:enhance class="fe-surface space-y-4 p-6">
					<div>
						<h2 class="fe-display text-lg font-bold">Our household notes</h2>
						<p class="mt-0.5 text-xs" style="color: var(--fe-ink-muted);">
							Private to {data.activeHousehold?.name} — track who loved it and tweaks that worked.
						</p>
					</div>

					{#if form?.notesSaved}
						<p
							class="border px-3 py-2 text-xs font-semibold"
							style="background-color: var(--fe-safe-bg); border-color: var(--fe-safe-border); color: var(--fe-safe-fg); border-radius: var(--fe-radius-btn);"
						>
							Household notes saved.
						</p>
					{/if}

					{#if data.eaters.length > 0}
						<div class="space-y-2.5">
							<p class="text-xs font-semibold uppercase" style="color: var(--fe-ink-muted);">
								Table verdicts
							</p>
							{#each data.eaters as eater (eater.id)}
								{@const currentVerdict = data.recipe.householdNote?.eaterVerdicts[eater.id] ?? ''}
								<div class="flex items-center justify-between gap-3 text-sm">
									<label for="verdict-{eater.id}" class="font-medium">{eater.name}</label>
									<select
										id="verdict-{eater.id}"
										name="verdict_{eater.id}"
										class="border px-2.5 py-1.5 text-xs font-medium"
										style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
									>
										{#each VERDICT_OPTIONS as opt (opt.value)}
											<option value={opt.value} selected={currentVerdict === opt.value}>
												{opt.label}
											</option>
										{/each}
									</select>
								</div>
							{/each}
						</div>
					{/if}

					<div class="space-y-1.5">
						<label for="hh-notes" class="block text-xs font-semibold uppercase" style="color: var(--fe-ink-muted);">
							Kitchen tweaks &amp; notes
						</label>
						<textarea
							id="hh-notes"
							name="notes"
							rows="3"
							placeholder="e.g. Blend sauce extra smooth; serve grated cheese in a separate ramekin."
							class="w-full border px-3 py-2 text-sm outline-none"
							style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
						>{data.recipe.householdNote?.notes ?? ''}</textarea>
					</div>

					<button
						type="submit"
						class="fe-btn-secondary cursor-pointer px-4 py-2 text-xs font-semibold"
					>
						Save household notes
					</button>
				</form>
			{/if}
		</section>

		<!-- METHOD OR EXTERNAL SOURCE (7 cols) -->
		<section class="lg:col-span-7">
			{#if data.recipe.sourceType === 'external'}
				<div class="fe-surface space-y-5 p-6 sm:p-8">
					{#if data.recipe.sourceReference?.bookTitle}
						<div class="space-y-3">
							<p class="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider uppercase" style="color: var(--fe-secondary);">
								<BookOpen class="h-3.5 w-3.5" />
								Cookbook reference
							</p>
							<h2 class="fe-display text-2xl font-bold">{data.recipe.sourceReference.bookTitle}</h2>
							<div class="flex flex-wrap gap-4 text-sm" style="color: var(--fe-ink-muted);">
								{#if data.recipe.sourceReference.author}
									<span>By <strong style="color: var(--fe-ink);">{data.recipe.sourceReference.author}</strong></span>
								{/if}
								{#if data.recipe.sourceReference.page}
									<span class="fe-mono font-semibold" style="color: var(--fe-primary);">
										{data.recipe.sourceReference.page}
									</span>
								{/if}
							</div>
							<p class="text-sm leading-relaxed" style="color: var(--fe-ink-muted);">
								Full method lives in your cookbook. Ingredients, allergy checks, weekly planner slots, and
								your household notes are tracked right here in Fussy Eater Club.
							</p>
						</div>
					{:else}
						<div class="space-y-3">
							<p class="text-xs font-semibold tracking-wider uppercase" style="color: var(--fe-secondary);">
								External recipe link
							</p>
							<h2 class="fe-display text-2xl font-bold">View full method on the original site</h2>
							<p class="text-sm leading-relaxed" style="color: var(--fe-ink-muted);">
								This recipe is bookmarked from an external site. Ingredients, allergy checks, and your
								household notes stay right here in Fussy Eater Club.
							</p>
						</div>
					{/if}
					{#if data.recipe.sourceUrl}
						<div class="pt-1">
							<a
								href={data.recipe.sourceUrl}
								target="_blank"
								rel="noopener noreferrer"
								class="fe-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold"
							>
								Open original recipe
								<ExternalLink class="h-4 w-4" />
							</a>
						</div>
					{/if}
				</div>
			{:else}
				<div class="fe-surface p-6 sm:p-8">
					<div class="flex items-center justify-between border-b pb-4" style="border-color: var(--fe-border);">
						<h2 class="fe-display text-xl font-bold">Method</h2>
						{#if data.recipe.steps.length > 0}
							<button
								type="button"
								onclick={startCookingMode}
								class="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold underline underline-offset-4"
								style="color: var(--fe-primary);"
							>
								<ChefHat class="h-3.5 w-3.5" />
								Open step-by-step cooking mode
							</button>
						{/if}
					</div>

					{#if data.recipe.steps.length === 0}
						<p class="mt-4 text-sm" style="color: var(--fe-ink-muted);">
							No method steps added yet.
						</p>
					{:else}
						<ol class="mt-5 space-y-6">
							{#each data.recipe.steps as step (step.id)}
								<li class="space-y-2.5">
									<div class="flex gap-3.5">
										<span
											class="fe-mono flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold"
											style="background-color: var(--fe-bg-subtle); color: var(--fe-ink);"
										>
											{step.stepNumber}
										</span>
										<p class="text-base leading-relaxed">{step.instruction}</p>
									</div>

									{#if step.fussyEaterTip}
										<div
											class="ml-10.5 border-l-2 py-1 pl-3.5 text-sm leading-relaxed"
											style="border-color: var(--fe-accent); color: var(--fe-ink-muted);"
										>
											<strong style="color: var(--fe-ink);">Fussy-eater tweak:</strong>
											{step.fussyEaterTip}
										</div>
									{/if}
								</li>
							{/each}
						</ol>
					{/if}
				</div>
			{/if}
		</section>
	</div>
</div>

<!-- DISTRACTION-FREE COOKING MODE OVERLAY (HIGH CONTRAST WCAG AAA + WAKE LOCK) -->
{#if cookingMode && data.recipe.steps.length > 0}
	{@const step = data.recipe.steps[currentStepIndex]}
	<div
		class="fixed inset-0 z-50 flex flex-col"
		style="background-color: #ffffff; color: #111827;"
		role="dialog"
		aria-modal="true"
		aria-label="Cooking mode for {data.recipe.title}"
	>
		<!-- Top Cooking Bar -->
		<div
			class="flex items-center justify-between gap-4 border-b px-5 py-4 sm:px-8"
			style="border-color: #d5deeb; background-color: #f7f9fc;"
		>
			<div class="min-w-0">
				<p class="fe-mono text-xs font-semibold uppercase" style="color: #2c527d;">
					Step {currentStepIndex + 1} of {data.recipe.steps.length}
					{#if wakeLockActive}
						&middot; Screen kept awake
					{/if}
				</p>
				<h2 class="fe-display truncate text-lg font-bold">{data.recipe.title}</h2>
			</div>

			<div class="flex items-center gap-2.5">
				<button
					type="button"
					onclick={() => (showCookingIngredients = !showCookingIngredients)}
					class="inline-flex cursor-pointer items-center gap-1.5 border px-3 py-2 text-xs font-bold"
					style="border-color: #9fb0c9; border-radius: 4px; background-color: {showCookingIngredients
						? '#1d4e89'
						: '#ffffff'}; color: {showCookingIngredients ? '#ffffff' : '#111827'};"
				>
					<ListChecks class="h-4 w-4" />
					Ingredients ({scaledServings})
				</button>

				<button
					type="button"
					onclick={() => (cookingMode = false)}
					class="inline-flex cursor-pointer items-center gap-1.5 border px-3 py-2 text-xs font-bold"
					style="border-color: #9fb0c9; border-radius: 4px; background-color: #ffffff; color: #111827;"
				>
					<X class="h-4 w-4" />
					Exit
				</button>
			</div>
		</div>

		<!-- Progress Bar -->
		<div class="h-1.5 w-full" style="background-color: #e8eef7;">
			<div
				class="h-full transition-all duration-200"
				style="background-color: #1d4e89; width: {((currentStepIndex + 1) / data.recipe.steps.length) * 100}%;"
			></div>
		</div>

		<!-- Main Cooking Body -->
		<div class="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center gap-8 overflow-y-auto px-6 py-10 sm:px-10">
			{#if showCookingIngredients}
				<div class="border p-5" style="border-color: #d5deeb; background-color: #f7f9fc; border-radius: 4px;">
					<h3 class="text-sm font-bold tracking-wide uppercase" style="color: #2c527d;">
						Scaled ingredients ({scaledServings} servings)
					</h3>
					<ul class="mt-3 grid gap-2 text-base sm:grid-cols-2">
						{#each data.recipe.ingredients as ing (ing.id)}
							<li class="flex justify-between gap-2 border-b pb-1.5" style="border-color: #d5deeb;">
								<span>{ing.rawName}</span>
								<span class="fe-mono font-bold" style="color: #1d4e89;">
									{formatScaledQuantity(ing.quantity, factor)} {ing.unit}
								</span>
							</li>
						{/each}
					</ul>
				</div>
			{/if}

			<div class="space-y-6">
				<span
					class="fe-mono inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-lg font-bold"
					style="width: 3rem; height: 3rem; background-color: #1d4e89; color: #ffffff;"
				>
					{step.stepNumber}
				</span>

				<p class="fe-display text-2xl leading-relaxed font-semibold sm:text-3xl">
					{step.instruction}
				</p>

				{#if step.fussyEaterTip}
					<div
						class="border-l-4 p-4 text-lg leading-relaxed"
						style="border-color: #9d174d; background-color: #fce7f0; color: #5c1031;"
					>
						<strong>Fussy-eater tweak:</strong>
						{step.fussyEaterTip}
					</div>
				{/if}
			</div>
		</div>

		<!-- Bottom Step Controls -->
		<div
			class="flex items-center justify-between gap-4 border-t px-6 py-4 sm:px-10"
			style="border-color: #d5deeb; background-color: #f7f9fc;"
		>
			<button
				type="button"
				disabled={currentStepIndex === 0}
				onclick={() => (currentStepIndex = Math.max(0, currentStepIndex - 1))}
				class="inline-flex cursor-pointer items-center gap-2 border px-5 py-3 text-sm font-bold disabled:opacity-35"
				style="border-color: #9fb0c9; background-color: #ffffff; color: #111827; border-radius: 4px;"
			>
				<ChevronLeft class="h-4 w-4" />
				Previous step
			</button>

			{#if currentStepIndex < data.recipe.steps.length - 1}
				<button
					type="button"
					onclick={() => (currentStepIndex += 1)}
					class="inline-flex cursor-pointer items-center gap-2 px-6 py-3 text-sm font-bold"
					style="background-color: #1d4e89; color: #ffffff; border-radius: 4px;"
				>
					Next step
					<ChevronRight class="h-4 w-4" />
				</button>
			{:else}
				<button
					type="button"
					onclick={() => (cookingMode = false)}
					class="inline-flex cursor-pointer items-center gap-2 px-6 py-3 text-sm font-bold"
					style="background-color: #176b5b; color: #ffffff; border-radius: 4px;"
				>
					<Check class="h-4 w-4" />
					Finish cooking
				</button>
			{/if}
		</div>
	</div>
{/if}
