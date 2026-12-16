<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData, PageData } from './$types';
	import {
		FOOD_GROUPS,
		FOOD_GROUP_LABELS,
		PLANT_COLOURS,
		PLANT_COLOUR_LABELS,
		isPlantFoodGroup,
		type FoodGroup,
		type PlantColour
	} from '#lib/domain/allergens';
	import { ArrowLeft, Check } from '@lucide/svelte';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let aliasTargetByName = $state<Record<string, string>>({});
	let foodGroupByName = $state<Record<string, string>>({});
	let plantColourByName = $state<Record<string, string>>({});

	const pendingOps = $derived.by(() => {
		const ops: Array<
			| { mode: 'alias'; name: string; targetId: string }
			| { mode: 'create'; name: string; foodGroup: FoodGroup; plantColour: PlantColour | null }
		> = [];

		for (const item of data.unmapped) {
			const targetId = aliasTargetByName[item.name];
			if (targetId) {
				ops.push({ mode: 'alias', name: item.name, targetId });
				continue;
			}
			const fg = foodGroupByName[item.name] as FoodGroup | undefined;
			if (!fg) continue;
			const colour = (plantColourByName[item.name] || null) as PlantColour | null;
			if (isPlantFoodGroup(fg) && !colour) continue;
			ops.push({ mode: 'create', name: item.name, foodGroup: fg, plantColour: colour });
		}
		return ops;
	});
</script>

<svelte:head>
	<title>Unmapped Ingredients — Admin — Fussy Eater Club</title>
</svelte:head>

<div class="mx-auto max-w-5xl px-5 py-10 sm:px-8">
	<a
		href="/admin/ingredients"
		class="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold hover:underline"
		style="color: var(--fe-ink-muted);"
	>
		<ArrowLeft class="h-3.5 w-3.5" />
		Back to canonical ingredients
	</a>

	{#if !data.authorized}
		<div class="fe-surface mx-auto max-w-md p-8 text-center">
			<h1 class="fe-display text-2xl font-bold">Admin access required</h1>
		</div>
	{:else}
		<div class="border-b pb-5" style="border-color: var(--fe-border);">
			<div class="flex items-center gap-3">
				<h1 class="fe-display text-3xl font-bold">Unmapped recipe ingredients</h1>
				<span
					class="fe-pill fe-mono border px-2.5 py-0.5 text-xs font-bold"
					style="background-color: var(--fe-bg-subtle); border-color: var(--fe-border);"
				>
					{data.unmapped.length}
				</span>
			</div>
			<p class="mt-1 text-sm" style="color: var(--fe-ink-muted);">
				Map each unrecognised ingredient as an alias of an existing canonical ingredient, or pick a
				food group (and plant colour for plants) to create it in bulk.
			</p>
		</div>

		{#if form?.summary}
			<div
				class="mt-5 border px-4 py-3 text-sm font-medium"
				style="background-color: var(--fe-safe-bg); border-color: var(--fe-safe-border); color: var(--fe-safe-fg); border-radius: var(--fe-radius-card);"
			>
				{form.summary}
			</div>
		{/if}

		{#if form?.failed && form.failed.length > 0}
			<div
				class="mt-3 border px-4 py-3 text-xs font-medium"
				style="background-color: var(--fe-allergy-bg); border-color: var(--fe-allergy-border); color: var(--fe-allergy-fg); border-radius: var(--fe-radius-card);"
			>
				Could not resolve: {form.failed.join('; ')}
			</div>
		{/if}

		{#if data.unmapped.length === 0}
			<div class="fe-surface mt-6 p-10 text-center">
				<p class="inline-flex items-center gap-2 text-base font-semibold" style="color: var(--fe-safe-fg);">
					<Check class="h-5 w-5" />
					All recipe ingredients are mapped to canonical ingredients.
				</p>
			</div>
		{:else}
			<form
				method="POST"
				action="?/bulkResolve"
				use:enhance={() => {
					return async ({ update }) => {
						aliasTargetByName = {};
						foodGroupByName = {};
						plantColourByName = {};
						await update();
					};
				}}
				class="mt-6 space-y-4"
			>
				<input type="hidden" name="operationsJson" value={JSON.stringify(pendingOps)} />

				<div class="flex items-center justify-between">
					<p class="text-xs" style="color: var(--fe-ink-muted);">
						{pendingOps.length} ready to apply
					</p>
					<button
						type="submit"
						disabled={pendingOps.length === 0}
						class="fe-btn-primary cursor-pointer px-4 py-2 text-xs font-semibold disabled:opacity-50"
					>
						Apply {pendingOps.length} change{pendingOps.length === 1 ? '' : 's'}
					</button>
				</div>

				<div class="fe-surface divide-y overflow-x-auto" style="border-color: var(--fe-border);">
					{#each data.unmapped as item (item.name)}
						{@const hasAlias = Boolean(aliasTargetByName[item.name])}
						{@const fg = foodGroupByName[item.name] ?? ''}
						<div
							class="grid grid-cols-12 items-center gap-3 p-4 text-sm"
							style="border-color: var(--fe-border);"
						>
							<div class="col-span-12 sm:col-span-3">
								<p class="font-semibold capitalize">{item.name}</p>
								<p class="fe-mono text-xs" style="color: var(--fe-ink-muted);">
									Used in {item.recipeCount} {item.recipeCount === 1 ? 'recipe' : 'recipes'}
								</p>
							</div>

							<div class="col-span-12 sm:col-span-4">
								<select
									aria-label="Map {item.name} as alias of"
									value={aliasTargetByName[item.name] ?? ''}
									onchange={(e) =>
										(aliasTargetByName = {
											...aliasTargetByName,
											[item.name]: e.currentTarget.value
										})}
									class="w-full border px-2.5 py-1.5 text-xs"
									style="background-color: var(--fe-bg); border-color: var(--fe-border); border-radius: var(--fe-radius-btn);"
								>
									<option value="">Map as alias of…</option>
									{#each data.canonicals as c (c.id)}
										<option value={c.id}>{c.name} ({FOOD_GROUP_LABELS[c.foodGroup]})</option>
									{/each}
								</select>
							</div>

							<div class="col-span-6 sm:col-span-3">
								<select
									aria-label="New food group for {item.name}"
									disabled={hasAlias}
									value={fg}
									onchange={(e) =>
										(foodGroupByName = {
											...foodGroupByName,
											[item.name]: e.currentTarget.value
										})}
									class="w-full border px-2.5 py-1.5 text-xs disabled:opacity-45"
									style="background-color: var(--fe-bg); border-color: var(--fe-border); border-radius: var(--fe-radius-btn);"
								>
									<option value="">Or create: Food group…</option>
									{#each FOOD_GROUPS as group (group)}
										<option value={group}>{FOOD_GROUP_LABELS[group]}</option>
									{/each}
								</select>
							</div>

							<div class="col-span-6 sm:col-span-2">
								{#if isPlantFoodGroup(fg) && !hasAlias}
									<select
										aria-label="Plant colour for {item.name}"
										value={plantColourByName[item.name] ?? ''}
										onchange={(e) =>
											(plantColourByName = {
												...plantColourByName,
												[item.name]: e.currentTarget.value
											})}
										class="w-full border px-2.5 py-1.5 text-xs"
										style="background-color: var(--fe-bg); border-color: var(--fe-border); border-radius: var(--fe-radius-btn);"
									>
										<option value="">Colour…</option>
										{#each PLANT_COLOURS as colour (colour)}
											<option value={colour}>{PLANT_COLOUR_LABELS[colour]}</option>
										{/each}
									</select>
								{/if}
							</div>
						</div>
					{/each}
				</div>
			</form>
		{/if}
	{/if}
</div>
