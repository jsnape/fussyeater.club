<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageData } from './$types';
	import { AISLE_ORDER, AISLE_LABELS, isDislikeFlag, type AisleCategory } from '#lib/domain/shopping';
	import { formatScaledQuantity } from '#lib/domain/fractions';
	import { Check, Plus, Trash2, Calendar, ChevronDown, ChevronRight } from '@lucide/svelte';

	interface ShoppingItemState {
		id: string;
		label: string;
		quantity: number | null;
		unit: string;
		aisleCategory: AisleCategory;
		checked: boolean;
		sourceRecipeIdsJson: string[];
		allergenFlagsJson: string[];
	}

	let { data }: { data: PageData } = $props();

	let items = $state<ShoppingItemState[]>([]);
	$effect(() => {
		items = data.items.map((i) => ({
			id: i.id,
			label: i.label,
			quantity: i.quantity,
			unit: i.unit,
			aisleCategory: i.aisleCategory as AisleCategory,
			checked: i.checked,
			sourceRecipeIdsJson: i.sourceRecipeIdsJson ?? [],
			allergenFlagsJson: i.allergenFlagsJson ?? []
		}));
	});

	let basketExpanded = $state(true);
	let collapsedAisles = $state<string[]>([]);

	function toggleAisle(aisle: string) {
		collapsedAisles = collapsedAisles.includes(aisle)
			? collapsedAisles.filter((a) => a !== aisle)
			: [...collapsedAisles, aisle];
	}

	function toggleAllAisles() {
		if (collapsedAisles.length > 0) {
			collapsedAisles = [];
		} else {
			collapsedAisles = groupedByAisle.map((g) => g.aisle);
		}
	}

	async function toggleItem(id: string) {
		const current = items.find((i) => i.id === id);
		if (!current) return;
		const nextChecked = !current.checked;

		items = items.map((i) => (i.id === id ? { ...i, checked: nextChecked } : i));

		const res = await fetch(`/api/shopping/items/${id}`, {
			method: 'PATCH',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ checked: nextChecked })
		});
		if (!res.ok) {
			items = items.map((i) => (i.id === id ? { ...i, checked: !nextChecked } : i));
		}
	}

	async function deleteItem(id: string) {
		const prev = items;
		items = items.filter((i) => i.id !== id);
		const res = await fetch(`/api/shopping/items/${id}`, { method: 'DELETE' });
		if (!res.ok) {
			items = prev;
		}
	}

	const uncheckedItems = $derived(items.filter((i) => !i.checked));
	const checkedItems = $derived(items.filter((i) => i.checked));
	const completionPercent = $derived(
		items.length > 0 ? Math.round((checkedItems.length / items.length) * 100) : 0
	);

	const groupedByAisle = $derived(
		AISLE_ORDER.map((aisle) => ({
			aisle,
			label: AISLE_LABELS[aisle],
			items: uncheckedItems.filter((i) => i.aisleCategory === aisle)
		})).filter((g) => g.items.length > 0)
	);

	function sourceLabels(ids: string[]): string {
		return ids
			.map((id) => data.recipeTitleById[id])
			.filter(Boolean)
			.join(', ');
	}
</script>

<svelte:head>
	<title>Shopping List — Fussy Eater Club</title>
</svelte:head>

<div class="mx-auto max-w-4xl px-5 py-10 sm:px-8">
	{#if !data.authenticated}
		<div class="fe-surface mx-auto max-w-lg space-y-4 p-8 text-center">
			<p class="text-xs font-semibold tracking-[0.14em] uppercase" style="color: var(--fe-secondary);">
				Smart Shopping List
			</p>
			<h1 class="fe-display text-3xl font-bold">Sign in to view your shopping list</h1>
			<p class="text-sm leading-relaxed" style="color: var(--fe-ink-muted);">
				Automatically merge ingredients from your weekly meal plan, group by supermarket aisle, and
				keep allergy warnings visible while you shop.
			</p>
			<div class="flex justify-center gap-3 pt-2">
				<a href="/login?next=/shopping" class="fe-btn-primary px-5 py-2.5 text-sm font-semibold">
					Log in
				</a>
				<a href="/register" class="fe-btn-secondary px-5 py-2.5 text-sm font-semibold">
					Start household
				</a>
			</div>
		</div>
	{:else}
		<!-- HEADER -->
		<div
			class="flex flex-col justify-between gap-4 border-b pb-6 sm:flex-row sm:items-end"
			style="border-color: var(--fe-border);"
		>
			<div class="space-y-1">
				<p class="text-xs font-semibold tracking-[0.14em] uppercase" style="color: var(--fe-secondary);">
					Shopping list · {data.activeHousehold?.name}
				</p>
				<h1 class="fe-display text-3xl font-bold">{data.list?.name ?? 'Shopping List'}</h1>
				<p class="fe-mono text-xs" style="color: var(--fe-ink-muted);">
					{uncheckedItems.length} left to pick up · {checkedItems.length} in basket
				</p>
			</div>

			<div class="flex flex-wrap items-center gap-2.5">
				<a
					href="/planner"
					class="fe-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold"
				>
					<Calendar class="h-3.5 w-3.5" />
					From meal plan
				</a>

				{#if items.length > 0}
					<form
						method="POST"
						action="?/startFreshList"
						use:enhance
						onsubmit={(e) => {
							if (!confirm('Archive this list and start a blank shopping list?')) {
								e.preventDefault();
							}
						}}
					>
						<button
							type="submit"
							class="fe-btn-secondary cursor-pointer px-3.5 py-2 text-xs font-semibold"
						>
							Start fresh
						</button>
					</form>
				{/if}
			</div>
		</div>

		<!-- COMPLETION PROGRESS BAR -->
		{#if items.length > 0}
			<div class="fe-surface mt-6 p-4">
				<div class="flex flex-wrap items-center justify-between gap-2 text-xs">
					<span class="font-semibold">
						Shopping progress:
						<span class="fe-mono" style="color: var(--fe-primary);">
							{checkedItems.length} of {items.length}
						</span>
						items in basket
					</span>
					<div class="flex items-center gap-3">
						{#if groupedByAisle.length > 1}
							<button
								type="button"
								onclick={toggleAllAisles}
								class="cursor-pointer font-semibold underline underline-offset-4"
								style="color: var(--fe-primary);"
							>
								{collapsedAisles.length > 0 ? 'Expand all aisles' : 'Collapse all aisles'}
							</button>
						{/if}
						<span class="fe-mono font-bold" style="color: var(--fe-secondary);">
							{completionPercent}%
						</span>
					</div>
				</div>
				<div
					class="mt-2.5 h-2 w-full overflow-hidden"
					style="background-color: var(--fe-bg-subtle); border-radius: 2px;"
					role="progressbar"
					aria-valuenow={completionPercent}
					aria-valuemin={0}
					aria-valuemax={100}
					aria-label="Shopping list completion"
				>
					<div
						class="h-full transition-all duration-300"
						style="width: {completionPercent}%; background-color: var(--fe-secondary);"
					></div>
				</div>
			</div>
		{/if}

		<!-- QUICK MANUAL ADD BAR -->
		<form
			method="POST"
			action="?/addManualItem"
			use:enhance={() => {
				return async ({ update }) => {
					await update({ reset: true });
				};
			}}
			class="fe-surface mt-6 grid grid-cols-12 gap-2.5 p-4"
		>
			<input
				name="label"
				type="text"
				required
				placeholder="Add an item (e.g. Kitchen roll, Oat milk, Apples)..."
				class="col-span-12 border px-3 py-2 text-sm outline-none sm:col-span-5"
				style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
			/>
			<input
				name="quantity"
				type="number"
				step="any"
				min="0"
				placeholder="Qty"
				class="fe-mono col-span-4 border px-2.5 py-2 text-sm outline-none sm:col-span-2"
				style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
			/>
			<input
				name="unit"
				type="text"
				placeholder="Unit"
				class="col-span-4 border px-2.5 py-2 text-sm outline-none sm:col-span-2"
				style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
			/>
			<select
				name="aisleCategory"
				aria-label="Aisle"
				class="col-span-4 border px-2 py-2 text-xs font-medium sm:col-span-2"
				style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
			>
				{#each AISLE_ORDER as aisle (aisle)}
					<option value={aisle}>{AISLE_LABELS[aisle]}</option>
				{/each}
			</select>
			<button
				type="submit"
				class="fe-btn-primary col-span-12 inline-flex cursor-pointer items-center justify-center gap-1 py-2 text-sm font-semibold sm:col-span-1"
				aria-label="Add item"
			>
				<Plus class="h-4 w-4" />
				<span class="sm:hidden">Add item</span>
			</button>
		</form>

		<!-- AISLE-GROUPED UNCHECKED ITEMS -->
		{#if items.length === 0}
			<div class="fe-surface mt-8 p-12 text-center">
				<h2 class="fe-display text-lg font-bold">Your shopping list is empty</h2>
				<p class="mt-1 text-sm" style="color: var(--fe-ink-muted);">
					Add items above, or build a merged list from your weekly meal plan.
				</p>
				<div class="mt-5 flex justify-center gap-3">
					<a href="/planner" class="fe-btn-primary px-4 py-2 text-sm font-semibold">
						Open meal planner
					</a>
					<a href="/recipes" class="fe-btn-secondary px-4 py-2 text-sm font-semibold">
						Browse recipes
					</a>
				</div>
			</div>
		{:else}
			<div class="mt-7 space-y-6">
				{#each groupedByAisle as group (group.aisle)}
					{@const collapsed = collapsedAisles.includes(group.aisle)}
					<section>
						<button
							type="button"
							onclick={() => toggleAisle(group.aisle)}
							aria-expanded={!collapsed}
							class="mb-2 flex w-full cursor-pointer items-center justify-between text-left"
						>
							<span class="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider uppercase" style="color: var(--fe-secondary);">
								{#if collapsed}
									<ChevronRight class="h-3.5 w-3.5" />
								{:else}
									<ChevronDown class="h-3.5 w-3.5" />
								{/if}
								{group.label}
							</span>
							<span class="fe-mono text-xs" style="color: var(--fe-ink-muted);">
								{group.items.length} {group.items.length === 1 ? 'item' : 'items'}
							</span>
						</button>

						{#if !collapsed}
						<div class="fe-surface divide-y" style="border-color: var(--fe-border);">
							{#each group.items as item (item.id)}
								{@const sources = sourceLabels(item.sourceRecipeIdsJson)}
								<div
									class="flex items-start justify-between gap-3 px-4 py-3.5"
									style="border-color: var(--fe-border);"
								>
									<button
										type="button"
										onclick={() => toggleItem(item.id)}
										class="flex flex-1 cursor-pointer items-start gap-3 text-left"
									>
										<span
											class="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border"
											style="border-radius: 4px; border-color: var(--fe-border-strong); background-color: var(--fe-surface);"
										></span>
										<div class="min-w-0">
											<p class="text-sm font-semibold">{item.label}</p>
											{#if sources}
												<p class="text-xs" style="color: var(--fe-ink-muted);">{sources}</p>
											{/if}
											{#if item.allergenFlagsJson.length > 0}
												<div class="mt-1.5 flex flex-wrap gap-1.5">
													{#each item.allergenFlagsJson as flag (flag)}
														{@const isDislike = isDislikeFlag(flag)}
														<span
															class="fe-pill border px-2 py-0.5 text-[11px] font-semibold"
															style={isDislike
																? 'background-color: var(--fe-tweak-bg); color: var(--fe-tweak-fg); border-color: var(--fe-tweak-border);'
																: 'background-color: var(--fe-allergy-bg); color: var(--fe-allergy-fg); border-color: var(--fe-allergy-border);'}
														>
															{flag}
														</span>
													{/each}
												</div>
											{/if}
										</div>
									</button>

									<div class="flex shrink-0 items-center gap-3">
										{#if item.quantity !== null || item.unit}
											<span class="fe-mono text-sm font-semibold" style="color: var(--fe-primary);">
												{formatScaledQuantity(item.quantity, 1)} {item.unit}
											</span>
										{/if}
										<button
											type="button"
											onclick={() => deleteItem(item.id)}
											class="cursor-pointer p-1 opacity-55 hover:opacity-100"
											aria-label="Remove {item.label}"
										>
											<Trash2 class="h-3.5 w-3.5" />
										</button>
									</div>
								</div>
							{/each}
						</div>
						{/if}
					</section>
				{/each}
			</div>

			<!-- COLLAPSIBLE "IN BASKET" SECTION -->
			{#if checkedItems.length > 0}
				<section class="mt-10 border-t pt-6" style="border-color: var(--fe-border);">
					<div class="mb-3 flex items-center justify-between">
						<button
							type="button"
							onclick={() => (basketExpanded = !basketExpanded)}
							class="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold tracking-wider uppercase"
							style="color: var(--fe-ink-muted);"
						>
							{#if basketExpanded}
								<ChevronDown class="h-4 w-4" />
							{:else}
								<ChevronRight class="h-4 w-4" />
							{/if}
							In basket ({checkedItems.length})
						</button>

						<form method="POST" action="?/clearChecked" use:enhance>
							<button
								type="submit"
								class="cursor-pointer text-xs font-semibold underline"
								style="color: var(--fe-accent);"
							>
								Clear checked
							</button>
						</form>
					</div>

					{#if basketExpanded}
						<div class="fe-surface divide-y opacity-75" style="border-color: var(--fe-border);">
							{#each checkedItems as item (item.id)}
								<div
									class="flex items-center justify-between gap-3 px-4 py-3"
									style="border-color: var(--fe-border);"
								>
									<button
										type="button"
										onclick={() => toggleItem(item.id)}
										class="flex flex-1 cursor-pointer items-center gap-3 text-left"
									>
										<span
											class="flex h-5 w-5 shrink-0 items-center justify-center border"
											style="border-radius: 4px; background-color: var(--fe-secondary); border-color: var(--fe-secondary); color: var(--fe-secondary-fg);"
										>
											<Check class="h-3.5 w-3.5" strokeWidth={3} />
										</span>
										<span class="text-sm line-through" style="color: var(--fe-ink-muted);">
											{item.label}
										</span>
									</button>

									{#if item.quantity !== null || item.unit}
										<span class="fe-mono text-xs" style="color: var(--fe-ink-muted);">
											{formatScaledQuantity(item.quantity, 1)} {item.unit}
										</span>
									{/if}
								</div>
							{/each}
						</div>
					{/if}
				</section>
			{/if}
		{/if}
	{/if}
</div>
