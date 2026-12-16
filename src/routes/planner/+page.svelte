<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import type { PageData } from './$types';
	import { evaluateHouseholdCompatibility } from '#lib/domain/compatibility';
	import { computePlantDiversity } from '#lib/domain/plant-diversity';
	import CompatibilityStrip from '#lib/components/CompatibilityStrip.svelte';
	import {
		ChevronLeft,
		ChevronRight,
		GripVertical,
		Search,
		Plus,
		X,
		ShoppingBasket,
		Clock,
		Check,
		Minus,
		Heart,
		Users,
		Copy
	} from '@lucide/svelte';

	type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack';

	interface PlannerEntry {
		id: string;
		planDate: string;
		mealSlot: MealSlot;
		recipeId: string | null;
		customTitle: string | null;
		servingsOverride: number | null;
		absentMemberIds: string[];
		guestCovers: number;
		notes: string;
	}

	type DragPayload =
		| { type: 'entry'; entryId: string }
		| { type: 'recipe'; recipeId: string };

	let { data }: { data: PageData } = $props();

	const ALL_SLOTS: Array<{ id: MealSlot; label: string }> = [
		{ id: 'breakfast', label: 'Breakfast' },
		{ id: 'lunch', label: 'Lunch' },
		{ id: 'dinner', label: 'Dinner' },
		{ id: 'snack', label: 'Snack' }
	];

	// Local optimistic state synced whenever week data reloads (SSR-initialized for zero flash)
	let entriesOverride = $state<PlannerEntry[] | null>(null);
	$effect(() => {
		void data.entries;
		entriesOverride = null;
	});
	const entries = $derived<PlannerEntry[]>(
		entriesOverride ??
			data.entries.map((e) => ({
				id: e.id,
				planDate: e.planDate,
				mealSlot: e.mealSlot,
				recipeId: e.recipeId,
				customTitle: e.customTitle,
				servingsOverride: e.servingsOverride,
				absentMemberIds: e.absentMemberIdsJson ?? [],
				guestCovers: e.guestCovers ?? 0,
				notes: e.notes
			}))
	);
	function setEntries(next: PlannerEntry[]) {
		entriesOverride = next;
	}

	// Default visible slots: Lunch & Dinner (plus auto-include Breakfast/Snack if entries exist in them)
	let visibleSlots = $state<MealSlot[]>(['lunch', 'dinner']);
	$effect(() => {
		const present = new Set<MealSlot>(visibleSlots);
		for (const e of data.entries) {
			present.add(e.mealSlot);
		}
		if (present.size !== visibleSlots.length) {
			visibleSlots = ALL_SLOTS.map((s) => s.id).filter((id) => present.has(id));
		}
	});

	function toggleSlot(slot: MealSlot) {
		if (visibleSlots.includes(slot)) {
			if (visibleSlots.length > 1) {
				visibleSlots = visibleSlots.filter((s) => s !== slot);
			}
		} else {
			const next = new Set([...visibleSlots, slot]);
			visibleSlots = ALL_SLOTS.map((s) => s.id).filter((id) => next.has(id));
		}
	}

	// Recipe lookup & compatibility precomputation
	const recipeById = $derived(new Map(data.recipes.map((r) => [r.id, r])));
	const compatibilityByRecipeId = $derived(
		new Map(
			data.recipes.map((r) => [
				r.id,
				evaluateHouseholdCompatibility(
					{
						allergens: r.allergens,
						textures: r.textures,
						ingredients: r.ingredients.map((i) => ({
							rawName: i.rawName,
							canonicalSlug: i.canonicalSlug,
							allergens: i.allergens,
							isOptional: i.isOptional
						}))
					},
					data.eaters
				)
			])
		)
	);

	function compatibilityForEntry(entry: PlannerEntry) {
		if (!entry.recipeId) return null;
		const r = recipeById.get(entry.recipeId);
		if (!r) return null;
		return evaluateHouseholdCompatibility(
			{
				allergens: r.allergens,
				textures: r.textures,
				ingredients: r.ingredients.map((i) => ({
					rawName: i.rawName,
					canonicalSlug: i.canonicalSlug,
					allergens: i.allergens,
					isOptional: i.isOptional
				}))
			},
			data.eaters,
			entry.absentMemberIds
		);
	}

	// Attendance popover & Repeat Last Week
	let attendanceEntryId = $state<string | null>(null);
	let repeatingWeek = $state(false);
	let infoNotice = $state<string | null>(null);

	async function updateAttendance(entryId: string, nextAbsent: string[], nextGuests: number) {
		const guests = Math.max(0, Math.min(20, nextGuests));
		const attendingCount = Math.max(0, data.eaters.length - nextAbsent.length);
		const computedServings =
			data.eaters.length > 0 ? Math.max(1, attendingCount + guests) : Math.max(1, guests || 4);

		const prev = entries;
		setEntries(
			entries.map((e) =>
				e.id === entryId
					? {
							...e,
							absentMemberIds: nextAbsent,
							guestCovers: guests,
							servingsOverride: computedServings
						}
					: e
			)
		);

		const res = await fetch(`/api/planner/entries/${entryId}`, {
			method: 'PATCH',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				absentMemberIds: nextAbsent,
				guestCovers: guests,
				servingsOverride: computedServings
			})
		});

		if (!res.ok) {
			setEntries(prev);
			statusNotice = 'Could not update meal attendance.';
		}
	}

	async function repeatLastWeek() {
		repeatingWeek = true;
		statusNotice = null;
		infoNotice = null;
		try {
			const res = await fetch('/api/planner/repeat', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ weekStart: data.startIso })
			});
			if (!res.ok) {
				statusNotice = 'Could not copy last week’s plan.';
				return;
			}
			const payload = (await res.json()) as { copied: number };
			if (payload.copied === 0) {
				infoNotice = 'No new meals found in last week to copy.';
			} else {
				infoNotice = `Copied ${payload.copied} meal${payload.copied === 1 ? '' : 's'} from last week.`;
				await invalidateAll();
			}
		} finally {
			repeatingWeek = false;
		}
	}

	// Recipe Search Sidebar state
	let searchQuery = $state('');
	let fitsEveryoneOnly = $state(false);
	let dairyFreeOnly = $state(false);
	let quickOnly = $state(false);
	let favsOnly = $state(false);

	const filteredSidebarRecipes = $derived(
		data.recipes.filter((r) => {
			if (searchQuery.trim()) {
				const q = searchQuery.toLowerCase();
				const hit =
					r.title.toLowerCase().includes(q) ||
					r.summary.toLowerCase().includes(q) ||
					r.ingredients.some((i) => i.rawName.toLowerCase().includes(q));
				if (!hit) return false;
			}
			if (fitsEveryoneOnly && data.eaters.length > 0) {
				const compat = compatibilityByRecipeId.get(r.id);
				if (compat && compat.overall !== 'safe') return false;
			}
			if (dairyFreeOnly && r.allergens.includes('dairy')) return false;
			if (quickOnly && r.prepMins + r.cookMins > 25) return false;
			if (favsOnly && !r.householdNote?.isFavorite) return false;
			return true;
		})
	);

	// Drag-and-drop state
	let dragging = $state<DragPayload | null>(null);
	let dropTargetKey = $state<string | null>(null);
	let statusNotice = $state<string | null>(null);

	function cellKey(dateIso: string, slot: MealSlot): string {
		return `${dateIso}::${slot}`;
	}

	function entriesForCell(dateIso: string, slot: MealSlot): PlannerEntry[] {
		return entries.filter((e) => e.planDate === dateIso && e.mealSlot === slot);
	}

	function handleDragStartEntry(event: DragEvent, entryId: string) {
		const payload: DragPayload = { type: 'entry', entryId };
		dragging = payload;
		event.dataTransfer?.setData('application/json', JSON.stringify(payload));
		event.dataTransfer?.setData('text/plain', entryId);
		if (event.dataTransfer) {
			event.dataTransfer.effectAllowed = 'move';
		}
	}

	function handleDragStartRecipe(event: DragEvent, recipeId: string) {
		const payload: DragPayload = { type: 'recipe', recipeId };
		dragging = payload;
		event.dataTransfer?.setData('application/json', JSON.stringify(payload));
		event.dataTransfer?.setData('text/plain', recipeId);
		if (event.dataTransfer) {
			event.dataTransfer.effectAllowed = 'copy';
		}
	}

	function handleDragEnd() {
		dragging = null;
		dropTargetKey = null;
	}

	function handleDragOver(event: DragEvent, dateIso: string, slot: MealSlot) {
		event.preventDefault();
		if (event.dataTransfer) {
			event.dataTransfer.dropEffect = dragging?.type === 'recipe' ? 'copy' : 'move';
		}
		dropTargetKey = cellKey(dateIso, slot);
	}

	function handleDragLeave(event: DragEvent, dateIso: string, slot: MealSlot) {
		const related = event.relatedTarget as Node | null;
		const current = event.currentTarget as HTMLElement;
		if (!related || !current.contains(related)) {
			if (dropTargetKey === cellKey(dateIso, slot)) {
				dropTargetKey = null;
			}
		}
	}

	async function handleDrop(event: DragEvent, dateIso: string, slot: MealSlot) {
		event.preventDefault();
		dropTargetKey = null;

		let payload = dragging;
		if (!payload) {
			try {
				const raw = event.dataTransfer?.getData('application/json');
				if (raw) payload = JSON.parse(raw) as DragPayload;
			} catch {
				payload = null;
			}
		}
		dragging = null;
		if (!payload) return;

		if (payload.type === 'entry') {
			await moveEntry(payload.entryId, dateIso, slot);
		} else if (payload.type === 'recipe') {
			await addRecipeToSlot(payload.recipeId, dateIso, slot);
		}
	}

	async function moveEntry(entryId: string, planDate: string, mealSlot: MealSlot) {
		const target = entries.find((e) => e.id === entryId);
		if (!target) return;
		if (target.planDate === planDate && target.mealSlot === mealSlot) return;

		const previous = { planDate: target.planDate, mealSlot: target.mealSlot };
		setEntries(entries.map((e) => (e.id === entryId ? { ...e, planDate, mealSlot } : e)));
		statusNotice = null;

		const res = await fetch(`/api/planner/entries/${entryId}`, {
			method: 'PATCH',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ planDate, mealSlot })
		});

		if (!res.ok) {
			setEntries(
				entries.map((e) =>
					e.id === entryId ? { ...e, planDate: previous.planDate, mealSlot: previous.mealSlot } : e
				)
			);
			statusNotice = 'Could not move that meal. Please try again.';
		}
	}

	async function addRecipeToSlot(recipeId: string, planDate: string, mealSlot: MealSlot) {
		const rec = recipeById.get(recipeId);
		if (!rec) return;

		const tempId = `temp_${crypto.randomUUID()}`;
		const defaultServings = data.eaters.length > 0 ? data.eaters.length : rec.servings;
		const optimistic: PlannerEntry = {
			id: tempId,
			planDate,
			mealSlot,
			recipeId,
			customTitle: null,
			servingsOverride: defaultServings,
			absentMemberIds: [],
			guestCovers: 0,
			notes: ''
		};
		setEntries([...entries, optimistic]);
		statusNotice = null;

		const res = await fetch('/api/planner/entries', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				planDate,
				mealSlot,
				recipeId,
				servingsOverride: defaultServings,
				absentMemberIds: [],
				guestCovers: 0
			})
		});

		if (!res.ok) {
			setEntries(entries.filter((e) => e.id !== tempId));
			statusNotice = 'Could not schedule that recipe.';
			return;
		}

		const created = (await res.json()) as PlannerEntry;
		setEntries(entries.map((e) => (e.id === tempId ? created : e)));
	}

	async function updateServings(entryId: string, nextServings: number) {
		const clamped = Math.max(1, Math.min(24, nextServings));
		const prev = entries.find((e) => e.id === entryId)?.servingsOverride ?? 4;
		setEntries(entries.map((e) => (e.id === entryId ? { ...e, servingsOverride: clamped } : e)));

		const res = await fetch(`/api/planner/entries/${entryId}`, {
			method: 'PATCH',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ servingsOverride: clamped })
		});
		if (!res.ok) {
			setEntries(entries.map((e) => (e.id === entryId ? { ...e, servingsOverride: prev } : e)));
		}
	}

	async function removeEntry(entryId: string) {
		const prev = entries;
		setEntries(entries.filter((e) => e.id !== entryId));
		const res = await fetch(`/api/planner/entries/${entryId}`, { method: 'DELETE' });
		if (!res.ok) {
			setEntries(prev);
			statusNotice = 'Could not remove that meal.';
		}
	}

	// Inline Custom Note ("Leftovers", "Pizza night") form per cell
	let addingNoteCell = $state<string | null>(null);
	let customNoteDraft = $state('');

	async function submitCustomNote(dateIso: string, slot: MealSlot) {
		const title = customNoteDraft.trim();
		if (!title) {
			addingNoteCell = null;
			return;
		}

		const tempId = `temp_${crypto.randomUUID()}`;
		setEntries([
			...entries,
			{
				id: tempId,
				planDate: dateIso,
				mealSlot: slot,
				recipeId: null,
				customTitle: title,
				servingsOverride: null,
				absentMemberIds: [],
				guestCovers: 0,
				notes: ''
			}
		]);
		customNoteDraft = '';
		addingNoteCell = null;

		const res = await fetch('/api/planner/entries', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ planDate: dateIso, mealSlot: slot, customTitle: title })
		});

		if (!res.ok) {
			setEntries(entries.filter((e) => e.id !== tempId));
			statusNotice = 'Could not save custom meal note.';
			return;
		}

		const created = (await res.json()) as PlannerEntry;
		setEntries(entries.map((e) => (e.id === tempId ? created : e)));
	}

	// Quick-add (click-to-schedule fallback for keyboard/touch users)
	let quickAddRecipeId = $state<string | null>(null);
	let quickAddDate = $state('');
	let quickAddSlot = $state<MealSlot>('dinner');

	function openQuickAdd(recipeId: string) {
		quickAddRecipeId = quickAddRecipeId === recipeId ? null : recipeId;
		quickAddDate = data.weekDays.find((d) => d.iso === data.todayIso)?.iso ?? data.weekDays[0]?.iso ?? '';
		quickAddSlot = visibleSlots.includes('dinner') ? 'dinner' : visibleSlots[0] ?? 'dinner';
	}

	async function confirmQuickAdd(recipeId: string) {
		if (!quickAddDate) return;
		await addRecipeToSlot(recipeId, quickAddDate, quickAddSlot);
		quickAddRecipeId = null;
	}

	// Shopping list generation modal (selective checkboxes)
	let showShoppingModal = $state(false);
	let selectedEntryIdsForShop = $state<string[]>([]);

	const plannedRecipeEntries = $derived(
		entries.filter((e) => Boolean(e.recipeId && recipeById.get(e.recipeId)))
	);

	function openShoppingModal() {
		selectedEntryIdsForShop = plannedRecipeEntries.map((e) => e.id);
		showShoppingModal = true;
	}

	function toggleEntryForShop(id: string) {
		selectedEntryIdsForShop = selectedEntryIdsForShop.includes(id)
			? selectedEntryIdsForShop.filter((x) => x !== id)
			: [...selectedEntryIdsForShop, id];
	}

	const weekRangeLabel = $derived(
		`${data.weekDays[0]?.dayNum} ${data.weekDays[0]?.monthShort} – ${data.weekDays[6]?.dayNum} ${data.weekDays[6]?.monthShort}`
	);

	// Live Weekly Progress + 30 Plants/Week + Eat the Rainbow stats
	const totalVisibleSlots = $derived(7 * visibleSlots.length);
	const filledSlotCount = $derived(
		new Set(
			entries
				.filter((e) => visibleSlots.includes(e.mealSlot))
				.map((e) => `${e.planDate}::${e.mealSlot}`)
		).size
	);
	const plannedAlertCount = $derived(
		entries.filter((e) => {
			const c = compatibilityForEntry(e);
			return c && c.overall !== 'safe';
		}).length
	);
	const plantStats = $derived.by(() => {
		const plannedIngredients = entries.flatMap((e) => {
			if (!e.recipeId) return [];
			const rec = recipeById.get(e.recipeId);
			if (!rec) return [];
			return rec.ingredients.map((i) => ({
				ingredientId: i.ingredientId,
				rawName: i.rawName
			}));
		});
		return computePlantDiversity(plannedIngredients, data.canonicalIngredients);
	});
</script>

<svelte:head>
	<title>Meal Planner — Fussy Eater Club</title>
</svelte:head>

<div class="mx-auto max-w-7xl px-5 py-8 sm:px-8">
	{#if !data.authenticated}
		<div class="fe-surface mx-auto max-w-lg space-y-4 p-8 text-center">
			<p class="text-xs font-semibold tracking-[0.14em] uppercase" style="color: var(--fe-secondary);">
				Weekly Meal Planner
			</p>
			<h1 class="fe-display text-3xl font-bold">Sign in to plan your week</h1>
			<p class="text-sm leading-relaxed" style="color: var(--fe-ink-muted);">
				Drag recipes onto any day or meal slot, see allergy and texture compatibility across your
				whole family, and build an aisle-grouped shopping list in one click.
			</p>
			<div class="flex justify-center gap-3 pt-2">
				<a href="/login?next=/planner" class="fe-btn-primary px-5 py-2.5 text-sm font-semibold">
					Log in
				</a>
				<a href="/register" class="fe-btn-secondary px-5 py-2.5 text-sm font-semibold">
					Start household
				</a>
			</div>
		</div>
	{:else}
		<!-- HEADER BAR -->
		<div
			class="flex flex-col justify-between gap-4 border-b pb-6 lg:flex-row lg:items-end"
			style="border-color: var(--fe-border);"
		>
			<div class="space-y-1">
				<p class="text-xs font-semibold tracking-[0.14em] uppercase" style="color: var(--fe-secondary);">
					Weekly planner · {data.activeHousehold?.name}
				</p>
				<div class="flex flex-wrap items-center gap-3">
					<h1 class="fe-display text-3xl font-bold">{weekRangeLabel}</h1>
					<div
						class="inline-flex items-center border text-xs"
						style="background-color: var(--fe-surface); border-color: var(--fe-border); border-radius: var(--fe-radius-btn);"
					>
						<a
							href="/planner?week={data.prevWeek}"
							class="inline-flex items-center px-2.5 py-1.5 hover:opacity-75"
							aria-label="Previous week"
						>
							<ChevronLeft class="h-4 w-4" />
						</a>
						<a
							href="/planner"
							class="border-x px-3 py-1.5 font-semibold hover:opacity-75"
							style="border-color: var(--fe-border);"
						>
							This week
						</a>
						<a
							href="/planner?week={data.nextWeek}"
							class="inline-flex items-center px-2.5 py-1.5 hover:opacity-75"
							aria-label="Next week"
						>
							<ChevronRight class="h-4 w-4" />
						</a>
					</div>
				</div>
			</div>

			<div class="flex flex-wrap items-center gap-3">
				<!-- Slot visibility toggles -->
				<div class="flex flex-wrap items-center gap-1.5 text-xs">
					<span class="mr-1 font-semibold uppercase" style="color: var(--fe-ink-muted);">Meals:</span>
					{#each ALL_SLOTS as slot (slot.id)}
						{@const active = visibleSlots.includes(slot.id)}
						<button
							type="button"
							onclick={() => toggleSlot(slot.id)}
							class="fe-pill cursor-pointer border px-2.5 py-1 font-semibold transition-colors"
							style={active
								? 'background-color: var(--fe-secondary); color: var(--fe-secondary-fg); border-color: var(--fe-secondary);'
								: 'background-color: var(--fe-surface); color: var(--fe-ink-muted); border-color: var(--fe-border);'}
						>
							{slot.label}
						</button>
					{/each}
				</div>

				<button
					type="button"
					onclick={repeatLastWeek}
					disabled={repeatingWeek}
					class="fe-btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-3.5 py-2 text-xs font-semibold disabled:opacity-50"
				>
					<Copy class="h-3.5 w-3.5" />
					{repeatingWeek ? 'Copying...' : 'Repeat last week'}
				</button>

				<button
					type="button"
					onclick={openShoppingModal}
					disabled={plannedRecipeEntries.length === 0}
					class="fe-btn-primary inline-flex cursor-pointer items-center gap-2 px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
				>
					<ShoppingBasket class="h-4 w-4" />
					Build shopping list ({plannedRecipeEntries.length})
				</button>
			</div>
		</div>

		{#if statusNotice}
			<div
				class="mt-4 border px-4 py-2.5 text-sm font-medium"
				style="background-color: var(--fe-allergy-bg); border-color: var(--fe-allergy-border); color: var(--fe-allergy-fg); border-radius: var(--fe-radius-card);"
			>
				{statusNotice}
			</div>
		{/if}

		{#if infoNotice}
			<div
				class="mt-4 border px-4 py-2.5 text-sm font-medium"
				style="background-color: var(--fe-safe-bg); border-color: var(--fe-safe-border); color: var(--fe-safe-fg); border-radius: var(--fe-radius-card);"
			>
				{infoNotice}
			</div>
		{/if}

		<!-- LIVE WEEKLY PROGRESS · 30 PLANTS · EAT THE RAINBOW -->
		<section class="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3" aria-label="Weekly nutrition and planning progress">
			<!-- Weekly planning progress -->
			<div class="fe-surface min-w-0 overflow-hidden p-4">
				<div class="flex items-baseline justify-between">
					<h2 class="text-xs font-bold tracking-wider uppercase" style="color: var(--fe-ink-muted);">
						Weekly progress
					</h2>
					<span class="fe-mono text-xs font-semibold" style="color: var(--fe-primary);">
						{filledSlotCount}/{totalVisibleSlots} slots
					</span>
				</div>
				<div class="mt-2.5 h-2 w-full overflow-hidden" style="background-color: var(--fe-bg-subtle); border-radius: 3px;">
					<div
						class="h-full transition-all duration-300"
						style="background-color: var(--fe-primary); width: {totalVisibleSlots > 0 ? Math.round((filledSlotCount / totalVisibleSlots) * 100) : 0}%;"
					></div>
				</div>
				<div class="mt-3 flex items-center justify-between text-xs" style="color: var(--fe-ink-muted);">
					<span>{entries.length} planned meal{entries.length === 1 ? '' : 's'}</span>
					<span
						class="font-semibold"
						style="color: {plannedAlertCount > 0 ? 'var(--fe-allergy-fg)' : 'var(--fe-safe-fg)'};"
					>
						{plannedAlertCount === 0 ? 'Zero conflicts' : `${plannedAlertCount} meal alert${plannedAlertCount === 1 ? '' : 's'}`}
					</span>
				</div>
			</div>

			<!-- 30 Plants a Week Diversity -->
			<div
				class="fe-surface min-w-0 overflow-hidden p-4"
				title={plantStats.plantNames.length > 0 ? `Plants: ${plantStats.plantNames.join(', ')}` : 'Plan meals with fruit, veg, herbs, or legumes to track plant diversity'}
			>
				<div class="flex items-baseline justify-between">
					<h2 class="text-xs font-bold tracking-wider uppercase" style="color: var(--fe-ink-muted);">
						Plant diversity
					</h2>
					<span class="fe-mono text-xs font-semibold" style="color: var(--fe-secondary);">
						{plantStats.uniquePlants} / {plantStats.goal}
					</span>
				</div>
				<div class="mt-2.5 h-2 w-full overflow-hidden" style="background-color: var(--fe-bg-subtle); border-radius: 3px;">
					<div
						class="h-full transition-all duration-300"
						style="background-color: var(--fe-secondary); width: {plantStats.percent}%;"
					></div>
				</div>
				<p class="mt-2.5 truncate text-xs" style="color: var(--fe-ink-muted);">
					{#if plantStats.plantNames.length > 0}
						{plantStats.plantNames.join(', ')}
					{:else}
						Add recipes to track your 30 plants/week goal
					{/if}
				</p>
			</div>

			<!-- Eat the Rainbow -->
			<div class="fe-surface min-w-0 overflow-hidden p-4">
				<div class="flex items-baseline justify-between">
					<h2 class="text-xs font-bold tracking-wider uppercase" style="color: var(--fe-ink-muted);">
						Eat the rainbow
					</h2>
					<span class="fe-mono text-xs font-semibold" style="color: var(--fe-ink);">
						{plantStats.coloursHit}/6 colours
					</span>
				</div>
				<div class="mt-2.5 grid grid-cols-6 gap-1.5">
					{#each plantStats.colourCounts as c (c.colour)}
						<div
							class="flex flex-col items-center gap-1"
							title={c.count > 0 ? `${c.label}: ${c.plants.join(', ')}` : `${c.label}: none yet`}
						>
							<div
								class="fe-mono flex h-7 w-full items-center justify-center border text-xs font-bold transition-colors"
								style="border-radius: 3px; {c.count > 0
									? `background-color: ${c.bg}; border-color: ${c.bg}; color: #ffffff;`
									: 'background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink-muted);'}"
							>
								{c.count > 0 ? c.count : '–'}
							</div>
							<span class="truncate text-[10px]" style="color: var(--fe-ink-muted);">
								{c.label.split(' ')[0]}
							</span>
						</div>
					{/each}
				</div>
			</div>
		</section>

		<!-- SPLIT WORKSPACE: 7-DAY DRAG BOARD + DRAGGABLE RECIPE SEARCH PANEL -->
		<div class="mt-6 grid gap-7 lg:grid-cols-12">
			<!-- LEFT (8 cols): 7-DAY CALENDAR BOARD -->
			<section class="space-y-3 lg:col-span-8" aria-label="Weekly meal schedule">
				{#each data.weekDays as day (day.iso)}
					{@const isToday = day.iso === data.todayIso}
					<div class="fe-surface overflow-hidden">
						<div
							class="flex items-center justify-between border-b px-4 py-2.5 text-xs"
							style="background-color: {isToday ? 'var(--fe-bg-subtle)' : 'var(--fe-surface)'}; border-color: var(--fe-border);"
						>
							<div class="flex items-center gap-2">
								<span class="fe-mono font-bold uppercase" style="color: var(--fe-ink);">
									{day.weekday} {day.dayNum} {day.monthShort}
								</span>
								{#if isToday}
									<span
										class="fe-pill px-2 py-0.5 text-[10px] font-bold uppercase"
										style="background-color: var(--fe-primary); color: var(--fe-primary-fg);"
									>
										Today
									</span>
								{/if}
							</div>
							<span class="text-[11px]" style="color: var(--fe-ink-muted);">
								Drop recipes or drag meals between slots
							</span>
						</div>

						<div
							class="grid divide-y sm:divide-x sm:divide-y-0"
							style="grid-template-columns: repeat({visibleSlots.length}, minmax(0, 1fr)); border-color: var(--fe-border);"
						>
							{#each visibleSlots as slot (slot)}
								{@const key = cellKey(day.iso, slot)}
								{@const cellEntries = entriesForCell(day.iso, slot)}
								{@const isOver = dropTargetKey === key}

								<div
									role="region"
									aria-label="{day.weekday} {slot}"
									data-drop-cell={key}
									ondragover={(e) => handleDragOver(e, day.iso, slot)}
									ondragleave={(e) => handleDragLeave(e, day.iso, slot)}
									ondrop={(e) => handleDrop(e, day.iso, slot)}
									class="flex min-h-28 flex-col justify-between gap-2.5 p-3 transition-colors"
									style="border-color: var(--fe-border); {isOver
										? 'background-color: var(--fe-bg-subtle); outline: 2px dashed var(--fe-primary); outline-offset: -3px;'
										: ''}"
								>
									<div class="space-y-2">
										<div class="flex items-center justify-between">
											<span
												class="text-[11px] font-bold tracking-wider uppercase"
												style="color: var(--fe-ink-muted);"
											>
												{slot}
											</span>
											<button
												type="button"
												onclick={() => {
													addingNoteCell = addingNoteCell === key ? null : key;
													customNoteDraft = '';
												}}
												class="cursor-pointer text-[11px] font-medium hover:underline"
												style="color: var(--fe-primary);"
											>
												+ Note
											</button>
										</div>

										<!-- Planned meal cards in this slot -->
										{#each cellEntries as entry (entry.id)}
											{@const rec = entry.recipeId ? recipeById.get(entry.recipeId) : null}
											{@const compat = compatibilityForEntry(entry)}
											{@const attendingCount = Math.max(0, data.eaters.length - entry.absentMemberIds.length)}

											<div
												role="listitem"
												draggable="true"
												data-entry-id={entry.id}
												ondragstart={(e) => handleDragStartEntry(e, entry.id)}
												ondragend={handleDragEnd}
												class="group cursor-grab border p-2.5 active:cursor-grabbing"
												style="background-color: var(--fe-bg); border-color: var(--fe-border-strong); border-radius: var(--fe-radius-btn); opacity: {dragging?.type === 'entry' && dragging.entryId === entry.id ? 0.45 : 1};"
											>
												<div class="flex items-start justify-between gap-1.5">
													<div class="flex min-w-0 items-start gap-1.5">
														<GripVertical
															class="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-45 group-hover:opacity-90"
															style="color: var(--fe-ink-muted);"
														/>
														<div class="min-w-0">
															{#if rec}
																<a
																	href="/recipes/{rec.slug}"
																	class="block truncate text-xs font-bold hover:underline"
																>
																	{rec.title}
																</a>
															{:else}
																<p class="text-xs font-semibold italic" style="color: var(--fe-ink);">
																	{entry.customTitle}
																</p>
															{/if}
														</div>
													</div>

													<button
														type="button"
														onclick={() => removeEntry(entry.id)}
														class="shrink-0 cursor-pointer p-0.5 opacity-55 hover:opacity-100"
														aria-label="Remove meal"
														title="Remove from plan"
													>
														<X class="h-3.5 w-3.5" />
													</button>
												</div>

												{#if rec}
													<div class="mt-2 flex flex-wrap items-center justify-between gap-2 pl-5">
														{#if compat && data.eaters.length > 0}
															<CompatibilityStrip compatibility={compat} compact={true} />
														{:else}
															<span class="fe-mono text-[11px]" style="color: var(--fe-ink-muted);">
																{rec.prepMins + rec.cookMins}m
															</span>
														{/if}

														<div class="flex items-center gap-1.5">
															{#if data.eaters.length > 0}
																<button
																	type="button"
																	onclick={() =>
																		(attendanceEntryId =
																			attendanceEntryId === entry.id ? null : entry.id)}
																	class="inline-flex cursor-pointer items-center gap-1 border px-1.5 py-0.5 text-[11px] font-semibold"
																	style="background-color: var(--fe-surface); border-color: {entry.absentMemberIds.length > 0 || entry.guestCovers > 0 ? 'var(--fe-primary)' : 'var(--fe-border)'}; color: var(--fe-ink); border-radius: 3px;"
																	title="Who’s eating &amp; guests"
																	aria-label="Who’s eating for {rec.title}"
																>
																	<Users class="h-3 w-3" />
																	<span class="fe-mono">
																		{attendingCount}{#if entry.guestCovers > 0}+{entry.guestCovers}g{/if}
																	</span>
																</button>
															{/if}

															<!-- Inline servings stepper -->
															<div
																class="inline-flex items-center border text-[11px]"
																style="background-color: var(--fe-surface); border-color: var(--fe-border); border-radius: 3px;"
															>
																<button
																	type="button"
																	onclick={() =>
																		updateServings(entry.id, (entry.servingsOverride ?? rec.servings) - 1)}
																	class="cursor-pointer px-1.5 py-0.5"
																	aria-label="Decrease planned servings"
																>
																	<Minus class="h-2.5 w-2.5" />
																</button>
																<span class="fe-mono px-1 font-bold">
																	{entry.servingsOverride ?? rec.servings}
																</span>
																<button
																	type="button"
																	onclick={() =>
																		updateServings(entry.id, (entry.servingsOverride ?? rec.servings) + 1)}
																	class="cursor-pointer px-1.5 py-0.5"
																	aria-label="Increase planned servings"
																>
																	<Plus class="h-2.5 w-2.5" />
																</button>
															</div>
														</div>
													</div>

													<!-- Inline "Who's eating?" & Guest Covers panel -->
													{#if attendanceEntryId === entry.id && data.eaters.length > 0}
														<div
															class="mt-2.5 ml-5 space-y-2 border p-2.5 text-xs"
															style="background-color: var(--fe-surface); border-color: var(--fe-border-strong); border-radius: var(--fe-radius-btn);"
														>
															<div class="flex items-center justify-between">
																<span class="text-[11px] font-bold uppercase" style="color: var(--fe-ink-muted);">
																	Who’s eating?
																</span>
																<button
																	type="button"
																	onclick={() => (attendanceEntryId = null)}
																	class="cursor-pointer text-[11px] font-semibold underline"
																	style="color: var(--fe-primary);"
																>
																	Done
																</button>
															</div>

															<div class="space-y-1">
																{#each data.eaters as eater (eater.id)}
																	{@const attending = !entry.absentMemberIds.includes(eater.id)}
																	<label class="flex cursor-pointer items-center gap-2">
																		<input
																			type="checkbox"
																			checked={attending}
																			onchange={() => {
																				const nextAbsent = attending
																					? [...entry.absentMemberIds, eater.id]
																					: entry.absentMemberIds.filter((x) => x !== eater.id);
																				updateAttendance(entry.id, nextAbsent, entry.guestCovers);
																			}}
																		/>
																		<span>{eater.name}</span>
																	</label>
																{/each}
															</div>

															<div
																class="flex items-center justify-between border-t pt-2"
																style="border-color: var(--fe-border);"
															>
																<span style="color: var(--fe-ink-muted);">Guests</span>
																<div class="inline-flex items-center gap-1.5">
																	<button
																		type="button"
																		disabled={entry.guestCovers === 0}
																		onclick={() =>
																			updateAttendance(entry.id, entry.absentMemberIds, entry.guestCovers - 1)}
																		class="cursor-pointer border px-1.5 py-0.5 disabled:opacity-35"
																		style="border-color: var(--fe-border); border-radius: 3px;"
																		aria-label="Decrease guests"
																	>
																		&minus;
																	</button>
																	<span class="fe-mono w-4 text-center font-bold">{entry.guestCovers}</span>
																	<button
																		type="button"
																		onclick={() =>
																			updateAttendance(entry.id, entry.absentMemberIds, entry.guestCovers + 1)}
																		class="cursor-pointer border px-1.5 py-0.5"
																		style="border-color: var(--fe-border); border-radius: 3px;"
																		aria-label="Increase guests"
																	>
																		+
																	</button>
																</div>
															</div>
														</div>
													{/if}
												{/if}
											</div>
										{/each}

										<!-- Empty drop hint -->
										{#if cellEntries.length === 0 && addingNoteCell !== key}
											<div
												class="flex min-h-14 items-center justify-center border border-dashed text-[11px]"
												style="border-color: {isOver ? 'var(--fe-primary)' : 'var(--fe-border)'}; color: {isOver ? 'var(--fe-primary)' : 'var(--fe-ink-muted)'}; border-radius: var(--fe-radius-btn);"
											>
												{isOver ? 'Drop meal here' : 'Drag recipe here'}
											</div>
										{/if}

										<!-- Inline custom note form -->
										{#if addingNoteCell === key}
											<form
												onsubmit={(e) => {
													e.preventDefault();
													submitCustomNote(day.iso, slot);
												}}
												class="flex gap-1.5"
											>
												<input
													type="text"
													bind:value={customNoteDraft}
													placeholder="Leftovers, takeaway..."
													class="min-w-0 flex-1 border px-2 py-1 text-xs outline-none"
													style="background-color: var(--fe-surface); border-color: var(--fe-border-strong); border-radius: var(--fe-radius-btn);"
												/>
												<button
													type="submit"
													class="fe-btn-primary cursor-pointer px-2.5 py-1 text-xs font-semibold"
												>
													Add
												</button>
											</form>
										{/if}
									</div>
								</div>
							{/each}
						</div>
					</div>
				{/each}
			</section>

			<!-- RIGHT (4 cols): STICKY DRAGGABLE RECIPE SEARCH PANEL -->
			<aside class="lg:col-span-4" aria-label="Draggable recipe search panel">
				<div class="fe-surface flex flex-col lg:sticky lg:top-20 lg:max-h-[calc(100vh-6.5rem)]">
					<div class="space-y-3 border-b p-4" style="border-color: var(--fe-border);">
						<div>
							<h2 class="fe-display text-lg font-bold">Add recipes</h2>
							<p class="text-xs" style="color: var(--fe-ink-muted);">
								Drag any dish onto the calendar, or click <strong>+</strong> to pick a day.
							</p>
						</div>

						<div class="relative">
							<Search
								class="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
								style="color: var(--fe-ink-muted);"
							/>
							<input
								type="search"
								bind:value={searchQuery}
								placeholder="Search recipes or ingredients..."
								class="w-full border py-2 pr-3 pl-9 text-xs outline-none"
								style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
							/>
						</div>

						<div class="flex flex-wrap gap-1.5 text-[11px]">
							{#if data.eaters.length > 0}
								<button
									type="button"
									onclick={() => (fitsEveryoneOnly = !fitsEveryoneOnly)}
									class="fe-pill inline-flex cursor-pointer items-center gap-1 border px-2.5 py-1 font-semibold"
									style={fitsEveryoneOnly
										? 'background-color: var(--fe-safe-bg); color: var(--fe-safe-fg); border-color: var(--fe-safe-border);'
										: 'background-color: var(--fe-bg); color: var(--fe-ink); border-color: var(--fe-border);'}
								>
									{#if fitsEveryoneOnly}
										<Check class="h-3 w-3" />
									{/if}
									Fits everyone
								</button>
							{/if}

							<button
								type="button"
								onclick={() => (dairyFreeOnly = !dairyFreeOnly)}
								class="fe-pill cursor-pointer border px-2.5 py-1 font-semibold"
								style={dairyFreeOnly
									? 'background-color: var(--fe-accent); color: var(--fe-accent-fg); border-color: var(--fe-accent);'
									: 'background-color: var(--fe-bg); color: var(--fe-ink); border-color: var(--fe-border);'}
							>
								Dairy-free
							</button>

							<button
								type="button"
								onclick={() => (quickOnly = !quickOnly)}
								class="fe-pill fe-mono cursor-pointer border px-2.5 py-1 font-semibold"
								style={quickOnly
									? 'background-color: var(--fe-secondary); color: var(--fe-secondary-fg); border-color: var(--fe-secondary);'
									: 'background-color: var(--fe-bg); color: var(--fe-ink); border-color: var(--fe-border);'}
							>
								&le; 25m
							</button>

							<button
								type="button"
								onclick={() => (favsOnly = !favsOnly)}
								class="fe-pill inline-flex cursor-pointer items-center gap-1 border px-2.5 py-1 font-semibold"
								style={favsOnly
									? 'background-color: var(--fe-accent-soft); color: var(--fe-accent); border-color: var(--fe-allergy-border);'
									: 'background-color: var(--fe-bg); color: var(--fe-ink); border-color: var(--fe-border);'}
							>
								<Heart class="h-3 w-3 {favsOnly ? 'fill-current' : ''}" />
								Favs
							</button>
						</div>
					</div>

					<!-- Scrollable Draggable Recipe List -->
					<div class="divide-y overflow-y-auto" style="border-color: var(--fe-border);">
						{#if filteredSidebarRecipes.length === 0}
							<div class="p-6 text-center text-xs" style="color: var(--fe-ink-muted);">
								No recipes match those filters.
							</div>
						{:else}
							{#each filteredSidebarRecipes as recipe (recipe.id)}
								{@const compat = compatibilityByRecipeId.get(recipe.id)}
								<div
									role="listitem"
									draggable="true"
									data-recipe-id={recipe.id}
									ondragstart={(e) => handleDragStartRecipe(e, recipe.id)}
									ondragend={handleDragEnd}
									class="group cursor-grab p-3.5 transition-colors hover:bg-slate-50/70 active:cursor-grabbing"
									style="border-color: var(--fe-border); opacity: {dragging?.type === 'recipe' && dragging.recipeId === recipe.id ? 0.45 : 1};"
								>
									<div class="flex items-start justify-between gap-2">
										<div class="flex min-w-0 items-start gap-2">
											<GripVertical
												class="mt-0.5 h-4 w-4 shrink-0 opacity-45 group-hover:opacity-90"
												style="color: var(--fe-ink-muted);"
											/>
											<div class="min-w-0">
												<p class="truncate text-sm font-bold">{recipe.title}</p>
												<p class="fe-mono mt-0.5 inline-flex items-center gap-1 text-[11px]" style="color: var(--fe-ink-muted);">
													<Clock class="h-3 w-3" />
													{recipe.prepMins + recipe.cookMins}m · {recipe.servings} serv
												</p>
											</div>
										</div>

										<button
											type="button"
											onclick={() => openQuickAdd(recipe.id)}
											class="fe-btn-secondary shrink-0 cursor-pointer p-1.5"
											title="Schedule {recipe.title}"
											aria-label="Schedule {recipe.title}"
										>
											<Plus class="h-3.5 w-3.5" />
										</button>
									</div>

									{#if compat && data.eaters.length > 0}
										<div class="mt-2 pl-6">
											<CompatibilityStrip compatibility={compat} compact={true} />
										</div>
									{/if}

									<!-- Click-to-schedule drawer (mobile & keyboard alternative to dragging) -->
									{#if quickAddRecipeId === recipe.id}
										<div
											class="mt-3 ml-6 space-y-2 border p-2.5"
											style="background-color: var(--fe-bg); border-color: var(--fe-border); border-radius: var(--fe-radius-btn);"
										>
											<div class="grid grid-cols-2 gap-2">
												<select
													bind:value={quickAddDate}
													aria-label="Choose day"
													class="border px-2 py-1 text-xs"
													style="background-color: var(--fe-surface); border-color: var(--fe-border); border-radius: 3px;"
												>
													{#each data.weekDays as d (d.iso)}
														<option value={d.iso}>{d.weekday} {d.dayNum}</option>
													{/each}
												</select>
												<select
													bind:value={quickAddSlot}
													aria-label="Choose meal slot"
													class="border px-2 py-1 text-xs capitalize"
													style="background-color: var(--fe-surface); border-color: var(--fe-border); border-radius: 3px;"
												>
													{#each visibleSlots as s (s)}
														<option value={s}>{s}</option>
													{/each}
												</select>
											</div>
											<button
												type="button"
												onclick={() => confirmQuickAdd(recipe.id)}
												class="fe-btn-primary w-full cursor-pointer py-1 text-xs font-semibold"
											>
												Add to plan
											</button>
										</div>
									{/if}
								</div>
							{/each}
						{/if}
					</div>
				</div>
			</aside>
		</div>
	{/if}
</div>

<!-- SELECTIVE SHOPPING LIST GENERATION MODAL -->
{#if showShoppingModal}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
		role="dialog"
		aria-modal="true"
		aria-label="Generate shopping list from weekly plan"
	>
		<div
			class="w-full max-w-lg border p-6"
			style="background-color: var(--fe-surface); border-color: var(--fe-border); border-radius: var(--fe-radius-card);"
		>
			<div class="flex items-start justify-between gap-3">
				<div>
					<h2 class="fe-display text-xl font-bold">Build shopping list</h2>
					<p class="mt-1 text-xs" style="color: var(--fe-ink-muted);">
						Uncheck any meals you already have ingredients for. Matching ingredients will be merged
						automatically.
					</p>
				</div>
				<button
					type="button"
					onclick={() => (showShoppingModal = false)}
					class="fe-btn-secondary cursor-pointer p-1.5"
					aria-label="Close"
				>
					<X class="h-4 w-4" />
				</button>
			</div>

			<form method="POST" action="/shopping?/generateFromPlan" class="mt-5 space-y-4">
				<input type="hidden" name="listName" value="Week of {weekRangeLabel}" />
				<input type="hidden" name="startDate" value={data.startIso} />
				<input type="hidden" name="endDate" value={data.endIso} />

				<div
					class="max-h-64 divide-y overflow-y-auto border"
					style="border-color: var(--fe-border); border-radius: var(--fe-radius-btn);"
				>
					{#each plannedRecipeEntries as entry (entry.id)}
						{@const rec = entry.recipeId ? recipeById.get(entry.recipeId) : null}
						{@const checked = selectedEntryIdsForShop.includes(entry.id)}
						{#if rec}
							<label
								class="flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
								style="border-color: var(--fe-border);"
							>
								<span class="flex items-center gap-2.5">
									<input
										type="checkbox"
										name="entryIds"
										value={entry.id}
										checked={checked}
										onchange={() => toggleEntryForShop(entry.id)}
									/>
									<span>
										<strong class="font-semibold">{rec.title}</strong>
										<span class="block text-xs capitalize" style="color: var(--fe-ink-muted);">
											{entry.planDate} · {entry.mealSlot}
										</span>
									</span>
								</span>
								<span class="fe-mono text-xs" style="color: var(--fe-ink-muted);">
									{entry.servingsOverride ?? rec.servings} serv
								</span>
							</label>
						{/if}
					{/each}
				</div>

				<div class="flex justify-end gap-2.5">
					<button
						type="button"
						onclick={() => (showShoppingModal = false)}
						class="fe-btn-secondary cursor-pointer px-4 py-2 text-sm font-semibold"
					>
						Cancel
					</button>
					<button
						type="submit"
						disabled={selectedEntryIdsForShop.length === 0}
						class="fe-btn-primary cursor-pointer px-5 py-2 text-sm font-semibold disabled:opacity-50"
					>
						Generate list ({selectedEntryIdsForShop.length})
					</button>
				</div>
			</form>
		</div>
	</div>
{/if}
