<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData, PageData } from './$types';
	import { AISLE_ORDER, AISLE_LABELS } from '#lib/domain/shopping';
	import {
		STANDARD_ALLERGEN_OPTIONS,
		FOOD_GROUPS,
		FOOD_GROUP_LABELS,
		PLANT_COLOURS,
		PLANT_COLOUR_LABELS,
		isPlantFoodGroup,
		mergeDefaultAllergens,
		foodGroupToAisle,
		formatAllergenLabel,
		type FoodGroup
	} from '#lib/domain/allergens';
	import { Plus, Search, Trash2, Pencil, ArrowRight } from '@lucide/svelte';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let searchQuery = $state('');
	let groupFilter = $state('');
	let sortBy = $state<'az' | 'za' | 'group'>('az');

	let newFoodGroup = $state<FoodGroup>('vegetable');
	let newAisle = $state<string>('produce');
	let newAllergens = $state<string[]>([]);

	let editingId = $state<string | null>(null);
	let editFoodGroup = $state<FoodGroup>('other');
	let editAllergens = $state<string[]>([]);

	function toggle(list: string[], item: string): string[] {
		return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
	}

	function handleNewGroupChange(group: FoodGroup) {
		newFoodGroup = group;
		newAisle = foodGroupToAisle(group);
		newAllergens = mergeDefaultAllergens(group, newAllergens);
	}

	function startEdit(ing: PageData['ingredients'][number]) {
		editingId = ing.id;
		editFoodGroup = (ing.foodGroup ?? 'other') as FoodGroup;
		editAllergens = [...(ing.allergensJson ?? [])];
	}

	const filtered = $derived.by(() => {
		const list = data.ingredients.filter((ing) => {
			if (groupFilter && ing.foodGroup !== groupFilter) return false;
			if (!searchQuery.trim()) return true;
			const q = searchQuery.toLowerCase();
			return (
				ing.name.toLowerCase().includes(q) ||
				ing.slug.toLowerCase().includes(q) ||
				ing.foodGroup.toLowerCase().includes(q) ||
				(ing.aliasesJson ?? []).some((a) => a.toLowerCase().includes(q)) ||
				(ing.allergensJson ?? []).some((a) => a.toLowerCase().includes(q))
			);
		});

		const sorted = [...list];
		if (sortBy === 'za') sorted.sort((a, b) => b.name.localeCompare(a.name));
		else if (sortBy === 'group')
			sorted.sort((a, b) => a.foodGroup.localeCompare(b.foodGroup) || a.name.localeCompare(b.name));
		else sorted.sort((a, b) => a.name.localeCompare(b.name));
		return sorted;
	});
</script>

<svelte:head>
	<title>Canonical Ingredients Admin — Fussy Eater Club</title>
</svelte:head>

<div class="mx-auto max-w-5xl px-5 py-10 sm:px-8">
	{#if !data.authorized}
		<div class="fe-surface mx-auto max-w-md space-y-3 p-8 text-center">
			<p class="text-xs font-semibold tracking-wider uppercase" style="color: var(--fe-accent);">
				Restricted area
			</p>
			<h1 class="fe-display text-2xl font-bold">Admin access required</h1>
			<p class="text-sm" style="color: var(--fe-ink-muted);">
				Canonical ingredient and allergen mappings can only be edited by site administrators.
			</p>
			<div class="pt-2">
				<a href="/recipes" class="fe-btn-primary inline-block px-4 py-2 text-sm font-semibold">
					Back to recipes
				</a>
			</div>
		</div>
	{:else}
		<div
			class="flex flex-col justify-between gap-4 border-b pb-6 sm:flex-row sm:items-end"
			style="border-color: var(--fe-border);"
		>
			<div>
				<p class="text-xs font-semibold tracking-[0.14em] uppercase" style="color: var(--fe-secondary);">
					Admin · Master taxonomy
				</p>
				<h1 class="fe-display mt-1 text-3xl font-bold">Canonical ingredients</h1>
				<p class="mt-1 text-sm" style="color: var(--fe-ink-muted);">
					Maintain food groups, plant colours, aliases, aisles, and the 15 UK/EU allergens.
				</p>
			</div>

			<a
				href="/admin/ingredients/unmapped"
				class="fe-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold"
			>
				Unmapped triage
				{#if data.unmappedCount > 0}
					<span
						class="fe-pill fe-mono px-1.5 py-0.5 text-[11px] font-bold"
						style="background-color: var(--fe-allergy-bg); color: var(--fe-allergy-fg);"
					>
						{data.unmappedCount}
					</span>
				{/if}
				<ArrowRight class="h-3.5 w-3.5" />
			</a>
		</div>

		{#if form?.error}
			<div
				class="mt-5 border px-4 py-3 text-sm font-medium"
				style="background-color: var(--fe-allergy-bg); border-color: var(--fe-allergy-border); color: var(--fe-allergy-fg); border-radius: var(--fe-radius-card);"
			>
				{form.error}
			</div>
		{/if}

		{#if form?.message}
			<div
				class="mt-5 border px-4 py-3 text-sm font-medium"
				style="background-color: var(--fe-safe-bg); border-color: var(--fe-safe-border); color: var(--fe-safe-fg); border-radius: var(--fe-radius-card);"
			>
				{form.message}
			</div>
		{/if}

		<!-- ADD CANONICAL INGREDIENT -->
		<form
			method="POST"
			action="?/create"
			use:enhance={() => {
				return async ({ update }) => {
					newAllergens = [];
					await update({ reset: true });
				};
			}}
			class="fe-surface mt-6 space-y-4 p-5"
		>
			<h2 class="fe-display text-lg font-bold">Add canonical ingredient</h2>
			<div class="grid gap-3 sm:grid-cols-12">
				<input
					name="name"
					type="text"
					required
					placeholder="e.g. Greek yoghurt"
					class="border px-3 py-2 text-sm outline-none sm:col-span-4"
					style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
				/>
				<select
					name="foodGroup"
					aria-label="Food group"
					value={newFoodGroup}
					onchange={(e) => handleNewGroupChange(e.currentTarget.value as FoodGroup)}
					class="border px-3 py-2 text-sm sm:col-span-3"
					style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
				>
					{#each FOOD_GROUPS as fg (fg)}
						<option value={fg}>{FOOD_GROUP_LABELS[fg]}</option>
					{/each}
				</select>
				<select
					name="aisleCategory"
					aria-label="Supermarket aisle"
					bind:value={newAisle}
					class="border px-3 py-2 text-sm sm:col-span-3"
					style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
				>
					{#each AISLE_ORDER as aisle (aisle)}
						<option value={aisle}>{AISLE_LABELS[aisle]}</option>
					{/each}
				</select>
				<button
					type="submit"
					class="fe-btn-primary inline-flex cursor-pointer items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold sm:col-span-2"
				>
					<Plus class="h-4 w-4" />
					Add
				</button>
			</div>

			<div class="grid gap-3 sm:grid-cols-12">
				{#if isPlantFoodGroup(newFoodGroup)}
					<select
						name="plantColour"
						aria-label="Plant colour"
						class="border px-3 py-2 text-xs sm:col-span-3"
						style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
					>
						<option value="">Plant colour (optional)</option>
						{#each PLANT_COLOURS as colour (colour)}
							<option value={colour}>{PLANT_COLOUR_LABELS[colour]}</option>
						{/each}
					</select>
				{/if}

				<input
					name="aliases"
					type="text"
					placeholder="Aliases (comma-separated, e.g. zucchini, baby courgette)"
					class="border px-3 py-2 text-xs outline-none {isPlantFoodGroup(newFoodGroup)
						? 'sm:col-span-5'
						: 'sm:col-span-7'}"
					style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
				/>

				<input
					name="description"
					type="text"
					placeholder="Short note (optional)"
					class="border px-3 py-2 text-xs outline-none {isPlantFoodGroup(newFoodGroup)
						? 'sm:col-span-4'
						: 'sm:col-span-5'}"
					style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
				/>
			</div>

			<div class="flex flex-wrap items-center gap-1.5 text-xs">
				<span class="font-semibold uppercase" style="color: var(--fe-ink-muted);">Allergens:</span>
				{#each STANDARD_ALLERGEN_OPTIONS as allergen (allergen.value)}
					{@const active = newAllergens.includes(allergen.value)}
					{#if active}
						<input type="hidden" name="allergens" value={allergen.value} />
					{/if}
					<button
						type="button"
						onclick={() => (newAllergens = toggle(newAllergens, allergen.value))}
						class="fe-pill cursor-pointer border px-2.5 py-0.5 font-semibold"
						style={active
							? 'background-color: var(--fe-allergy-bg); color: var(--fe-allergy-fg); border-color: var(--fe-allergy-border);'
							: 'background-color: var(--fe-bg); color: var(--fe-ink-muted); border-color: var(--fe-border);'}
					>
						{allergen.label}
					</button>
				{/each}
			</div>
		</form>

		<!-- SEARCH, FILTER & TABLE -->
		<div class="mt-8 flex flex-wrap items-center justify-between gap-3">
			<div class="flex flex-wrap items-center gap-2.5">
				<div class="relative w-64">
					<Search
						class="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
						style="color: var(--fe-ink-muted);"
					/>
					<input
						type="search"
						bind:value={searchQuery}
						placeholder="Filter name, alias, allergen..."
						class="w-full border py-2 pr-3 pl-9 text-sm outline-none"
						style="background-color: var(--fe-surface); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
					/>
				</div>

				<select
					bind:value={groupFilter}
					aria-label="Filter by food group"
					class="border px-3 py-2 text-xs font-medium"
					style="background-color: var(--fe-surface); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
				>
					<option value="">All food groups</option>
					{#each FOOD_GROUPS as fg (fg)}
						<option value={fg}>{FOOD_GROUP_LABELS[fg]}</option>
					{/each}
				</select>

				<select
					bind:value={sortBy}
					aria-label="Sort ingredients"
					class="border px-3 py-2 text-xs font-medium"
					style="background-color: var(--fe-surface); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
				>
					<option value="az">Name A–Z</option>
					<option value="za">Name Z–A</option>
					<option value="group">Food group</option>
				</select>
			</div>

			<span class="fe-mono text-xs" style="color: var(--fe-ink-muted);">
				{filtered.length} of {data.ingredients.length} ingredients
			</span>
		</div>

		<div class="fe-surface mt-4 divide-y" style="border-color: var(--fe-border);">
			{#each filtered as ing (ing.id)}
				<div class="p-4" style="border-color: var(--fe-border);">
					{#if editingId === ing.id}
						<form
							method="POST"
							action="?/update"
							use:enhance={() => {
								return async ({ update }) => {
									editingId = null;
									await update();
								};
							}}
							class="space-y-3"
						>
							<input type="hidden" name="id" value={ing.id} />
							<div class="grid gap-3 sm:grid-cols-12">
								<input
									name="name"
									type="text"
									required
									value={ing.name}
									class="border px-3 py-1.5 text-sm sm:col-span-4"
									style="background-color: var(--fe-bg); border-color: var(--fe-border); border-radius: var(--fe-radius-btn);"
								/>
								<select
									name="foodGroup"
									value={editFoodGroup}
									onchange={(e) => {
										const fg = e.currentTarget.value as FoodGroup;
										editFoodGroup = fg;
										editAllergens = mergeDefaultAllergens(fg, editAllergens);
									}}
									class="border px-3 py-1.5 text-sm sm:col-span-3"
									style="background-color: var(--fe-bg); border-color: var(--fe-border); border-radius: var(--fe-radius-btn);"
								>
									{#each FOOD_GROUPS as fg (fg)}
										<option value={fg}>{FOOD_GROUP_LABELS[fg]}</option>
									{/each}
								</select>
								<select
									name="aisleCategory"
									class="border px-3 py-1.5 text-sm sm:col-span-3"
									style="background-color: var(--fe-bg); border-color: var(--fe-border); border-radius: var(--fe-radius-btn);"
								>
									{#each AISLE_ORDER as aisle (aisle)}
										<option value={aisle} selected={ing.aisleCategory === aisle}>
											{AISLE_LABELS[aisle]}
										</option>
									{/each}
								</select>
								<div class="flex gap-2 sm:col-span-2">
									<button
										type="submit"
										class="fe-btn-primary flex-1 cursor-pointer px-3 py-1.5 text-xs font-semibold"
									>
										Save
									</button>
									<button
										type="button"
										onclick={() => (editingId = null)}
										class="fe-btn-secondary cursor-pointer px-2.5 py-1.5 text-xs font-semibold"
									>
										Cancel
									</button>
								</div>
							</div>

							<div class="grid gap-3 sm:grid-cols-12">
								{#if isPlantFoodGroup(editFoodGroup)}
									<select
										name="plantColour"
										class="border px-3 py-1.5 text-xs sm:col-span-3"
										style="background-color: var(--fe-bg); border-color: var(--fe-border); border-radius: var(--fe-radius-btn);"
									>
										<option value="">No colour</option>
										{#each PLANT_COLOURS as colour (colour)}
											<option value={colour} selected={ing.plantColour === colour}>
												{PLANT_COLOUR_LABELS[colour]}
											</option>
										{/each}
									</select>
								{/if}
								<input
									name="aliases"
									type="text"
									value={(ing.aliasesJson ?? []).join(', ')}
									placeholder="Aliases (comma-separated)"
									class="border px-3 py-1.5 text-xs sm:col-span-5"
									style="background-color: var(--fe-bg); border-color: var(--fe-border); border-radius: var(--fe-radius-btn);"
								/>
								<input
									name="description"
									type="text"
									value={ing.description ?? ''}
									placeholder="Description"
									class="border px-3 py-1.5 text-xs sm:col-span-4"
									style="background-color: var(--fe-bg); border-color: var(--fe-border); border-radius: var(--fe-radius-btn);"
								/>
							</div>

							<div class="flex flex-wrap items-center gap-1.5 text-xs">
								{#each STANDARD_ALLERGEN_OPTIONS as allergen (allergen.value)}
									{@const active = editAllergens.includes(allergen.value)}
									{#if active}
										<input type="hidden" name="allergens" value={allergen.value} />
									{/if}
									<button
										type="button"
										onclick={() => (editAllergens = toggle(editAllergens, allergen.value))}
										class="fe-pill cursor-pointer border px-2 py-0.5 font-semibold"
										style={active
											? 'background-color: var(--fe-allergy-bg); color: var(--fe-allergy-fg); border-color: var(--fe-allergy-border);'
											: 'background-color: var(--fe-bg); color: var(--fe-ink-muted); border-color: var(--fe-border);'}
									>
										{allergen.label}
									</button>
								{/each}
							</div>
						</form>
					{:else}
						<div class="flex flex-wrap items-center justify-between gap-3">
							<div>
								<div class="flex flex-wrap items-center gap-2">
									<span class="font-semibold">{ing.name}</span>
									<span
										class="fe-pill border px-2 py-0.5 text-[11px] font-medium"
										style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink-muted);"
									>
										{FOOD_GROUP_LABELS[ing.foodGroup]}
									</span>
									{#if ing.plantColour}
										<span
											class="fe-pill border px-2 py-0.5 text-[11px] font-medium"
											style="background-color: var(--fe-safe-bg); border-color: var(--fe-safe-border); color: var(--fe-safe-fg);"
										>
											{PLANT_COLOUR_LABELS[ing.plantColour]}
										</span>
									{/if}
									{#each ing.allergensJson ?? [] as allergen (allergen)}
										<span
											class="fe-pill border px-2 py-0.5 text-[11px] font-semibold"
											style="background-color: var(--fe-allergy-bg); color: var(--fe-allergy-fg); border-color: var(--fe-allergy-border);"
										>
											{formatAllergenLabel(allergen)}
										</span>
									{/each}
								</div>
								<p class="fe-mono mt-0.5 text-[11px]" style="color: var(--fe-ink-muted);">
									aisle: {AISLE_LABELS[ing.aisleCategory]}
									{#if (ing.aliasesJson ?? []).length > 0}
										&middot; aliases: {(ing.aliasesJson ?? []).join(', ')}
									{/if}
								</p>
							</div>

							<div class="flex items-center gap-2">
								<button
									type="button"
									onclick={() => startEdit(ing)}
									class="fe-btn-secondary inline-flex cursor-pointer items-center gap-1 px-2.5 py-1 text-xs font-semibold"
								>
									<Pencil class="h-3 w-3" />
									Edit
								</button>
								<form method="POST" action="?/delete" use:enhance>
									<input type="hidden" name="id" value={ing.id} />
									<button
										type="submit"
										class="fe-btn-secondary cursor-pointer p-1.5"
										aria-label="Delete {ing.name}"
									>
										<Trash2 class="h-3.5 w-3.5" />
									</button>
								</form>
							</div>
						</div>
					{/if}
				</div>
			{/each}
		</div>
	{/if}
</div>
