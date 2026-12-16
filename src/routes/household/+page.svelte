<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData, PageData } from './$types';
	import {
		STANDARD_ALLERGENS,
		formatAllergenLabel,
		type AllergySeverity
	} from '#lib/domain/allergens';
	import {
		Plus,
		X,
		Copy,
		Check,
		Trash2,
		UserPlus,
		Mail,
		ShieldAlert,
		AlertTriangle,
		Heart,
		Pencil
	} from '@lucide/svelte';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const AVATAR_COLORS = [
		{ hex: '#456482', label: 'Slate Blue' },
		{ hex: '#466F6B', label: 'Eucalyptus' },
		{ hex: '#9C5B70', label: 'Dusty Rose' },
		{ hex: '#6C648B', label: 'Soft Plum' },
		{ hex: '#262F3B', label: 'Charcoal' }
	];

	const QUICK_PRESETS: Record<'allergy' | 'dislike' | 'texture_avoid' | 'safe_food', readonly string[]> = {
		allergy: STANDARD_ALLERGENS,
		dislike: ['mushrooms', 'onions', 'broccoli', 'tomatoes', 'peas', 'peppers'],
		texture_avoid: ['creamy', 'mushy', 'chunky', 'mixed', 'crunchy', 'slimy'],
		safe_food: ['pasta', 'cucumber', 'rice', 'chicken', 'carrot', 'banana']
	};

	let allergySeverityByEater = $state<Record<string, AllergySeverity>>({});
	function getAllergySeverity(eaterId: string): AllergySeverity {
		return allergySeverityByEater[eaterId] ?? 'severe';
	}
	function setAllergySeverity(eaterId: string, sev: AllergySeverity) {
		allergySeverityByEater = { ...allergySeverityByEater, [eaterId]: sev };
	}

	let selectedColor = $state('#456482');
	let copiedCode = $state<string | null>(null);
	let editingEaterId = $state<string | null>(null);
	let showNewHouseholdForm = $state(false);
	let showJoinForm = $state(false);

	// Track active preference kind per eater card
	let prefKindByEater = $state<Record<string, 'allergy' | 'dislike' | 'texture_avoid' | 'safe_food'>>({});

	function getPrefKind(eaterId: string) {
		return prefKindByEater[eaterId] ?? 'allergy';
	}

	function setPrefKind(
		eaterId: string,
		kind: 'allergy' | 'dislike' | 'texture_avoid' | 'safe_food'
	) {
		prefKindByEater = { ...prefKindByEater, [eaterId]: kind };
	}

	async function copyInviteLink(code: string) {
		const link = `${data.appOrigin}/join/${code}`;
		try {
			await navigator.clipboard.writeText(link);
			copiedCode = code;
			setTimeout(() => {
				if (copiedCode === code) copiedCode = null;
			}, 2200);
		} catch {
			// Fallback if clipboard unavailable
		}
	}

	function formatDate(unixSeconds: number): string {
		return new Date(unixSeconds * 1000).toLocaleDateString('en-GB', {
			day: 'numeric',
			month: 'short'
		});
	}

	const isOwner = $derived(data.activeHousehold?.role === 'owner');
</script>

<svelte:head>
	<title>Household &amp; Eater Profiles — Fussy Eater Club</title>
</svelte:head>

<div class="mx-auto max-w-6xl px-5 py-10 sm:px-8">
	<!-- HEADER & HOUSEHOLD SWITCHER -->
	<div
		class="flex flex-col justify-between gap-5 border-b pb-7 lg:flex-row lg:items-end"
		style="border-color: var(--fe-border);"
	>
		<div class="space-y-1.5">
			<p class="text-xs font-semibold tracking-[0.14em] uppercase" style="color: var(--fe-secondary);">
				Household workspace
			</p>
			<div class="flex flex-wrap items-center gap-3">
				<h1 class="fe-display text-3xl font-bold">
					{data.activeHousehold?.name ?? 'Your Household'}
				</h1>
				{#if data.activeHousehold}
					<span
						class="fe-pill border px-2.5 py-0.5 text-xs font-semibold capitalize"
						style="background-color: var(--fe-bg-subtle); border-color: var(--fe-border); color: var(--fe-ink-muted);"
					>
						{data.activeHousehold.role}
					</span>
				{/if}
			</div>
			<p class="text-sm" style="color: var(--fe-ink-muted);">
				Manage everyone eating at your table, their allergies and sensory rules, and who shares this
				household.
			</p>
		</div>

		<div class="flex flex-wrap items-center gap-2.5">
			{#if data.households.length > 1}
				<form method="POST" action="?/switchHousehold" class="flex items-center gap-2">
					<select
						name="householdId"
						onchange={(e) => e.currentTarget.form?.requestSubmit()}
						class="border px-3 py-2 text-xs font-semibold"
						style="background-color: var(--fe-surface); border-color: var(--fe-border-strong); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
						aria-label="Switch active household"
					>
						{#each data.households as hh (hh.id)}
							<option value={hh.id} selected={hh.id === data.activeHousehold?.id}>
								{hh.name} ({hh.role})
							</option>
						{/each}
					</select>
				</form>
			{/if}

			<button
				type="button"
				onclick={() => {
					showJoinForm = !showJoinForm;
					showNewHouseholdForm = false;
				}}
				class="fe-btn-secondary cursor-pointer px-3 py-2 text-xs font-semibold"
			>
				Join with code
			</button>
			<button
				type="button"
				onclick={() => {
					showNewHouseholdForm = !showNewHouseholdForm;
					showJoinForm = false;
				}}
				class="fe-btn-secondary cursor-pointer px-3 py-2 text-xs font-semibold"
			>
				+ New household
			</button>
		</div>
	</div>

	<!-- Inline status banners -->
	{#if form?.error}
		<div
			class="mt-6 border px-4 py-3 text-sm font-medium"
			style="background-color: var(--fe-allergy-bg); border-color: var(--fe-allergy-border); color: var(--fe-allergy-fg); border-radius: var(--fe-radius-card);"
			role="alert"
		>
			{form.error}
		</div>
	{/if}

	{#if form?.message}
		<div
			class="mt-6 border px-4 py-3 text-sm font-medium"
			style="background-color: var(--fe-safe-bg); border-color: var(--fe-safe-border); color: var(--fe-safe-fg); border-radius: var(--fe-radius-card);"
		>
			{form.message}
		</div>
	{/if}

	<!-- Optional inline forms: Create Household / Join Household -->
	{#if showNewHouseholdForm}
		<form
			method="POST"
			action="?/createHousehold"
			class="fe-surface mt-6 flex flex-col gap-3 p-5 sm:flex-row sm:items-end"
		>
			<div class="flex-1 space-y-1">
				<label for="new-hh-name" class="block text-xs font-semibold">New household name</label>
				<input
					id="new-hh-name"
					name="name"
					type="text"
					required
					placeholder="e.g. Grandma’s Kitchen"
					class="w-full border px-3 py-2 text-sm outline-none"
					style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
				/>
			</div>
			<button type="submit" class="fe-btn-primary cursor-pointer px-4 py-2 text-sm font-semibold">
				Create household
			</button>
		</form>
	{/if}

	{#if showJoinForm}
		<form
			method="POST"
			action="?/joinHousehold"
			class="fe-surface mt-6 flex flex-col gap-3 p-5 sm:flex-row sm:items-end"
		>
			<div class="flex-1 space-y-1">
				<label for="join-code" class="block text-xs font-semibold">Household invite code</label>
				<input
					id="join-code"
					name="code"
					type="text"
					required
					placeholder="e.g. K7MP-4N9Q"
					class="fe-mono w-full border px-3 py-2 text-sm uppercase outline-none"
					style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
				/>
			</div>
			<button type="submit" class="fe-btn-primary cursor-pointer px-4 py-2 text-sm font-semibold">
				Join household
			</button>
		</form>
	{/if}

	<!-- MAIN CONTENT: 2-COLUMN LAYOUT -->
	<div class="mt-8 grid gap-10 lg:grid-cols-12">
		<!-- LEFT (7 cols): PEOPLE AT YOUR TABLE (EATER PROFILES) -->
		<section class="space-y-6 lg:col-span-7">
			<div>
				<h2 class="fe-display text-2xl font-bold">People at your table</h2>
				<p class="mt-1 text-sm" style="color: var(--fe-ink-muted);">
					Kids and guests don’t need their own logins. Every recipe and dinner plan checks these
					profiles automatically.
				</p>
			</div>

			{#if data.eaters.length === 0}
				<div class="fe-surface p-6 text-sm" style="color: var(--fe-ink-muted);">
					No eater profiles yet. Add your first person below so recipes can score compatibility for
					your table.
				</div>
			{:else}
				<div class="space-y-5">
					{#each data.eaters as eater (eater.id)}
						{@const allergies = eater.preferences.filter((p) => p.kind === 'allergy')}
						{@const dislikes = eater.preferences.filter((p) => p.kind === 'dislike')}
						{@const textures = eater.preferences.filter((p) => p.kind === 'texture_avoid')}
						{@const safeFoods = eater.preferences.filter((p) => p.kind === 'safe_food')}
						{@const activeKind = getPrefKind(eater.id)}

						<article class="fe-surface p-5 sm:p-6">
							{#if editingEaterId === eater.id}
								<form
									method="POST"
									action="?/updateEater"
									use:enhance={() => {
										return async ({ update }) => {
											editingEaterId = null;
											await update();
										};
									}}
									class="space-y-3"
								>
									<input type="hidden" name="eaterId" value={eater.id} />
									<div class="grid gap-3 sm:grid-cols-2">
										<div>
											<label for="edit-name-{eater.id}" class="block text-xs font-semibold">
												Name
											</label>
											<input
												id="edit-name-{eater.id}"
												name="name"
												type="text"
												required
												value={eater.name}
												class="mt-1 w-full border px-3 py-2 text-sm"
												style="background-color: var(--fe-bg); border-color: var(--fe-border); border-radius: var(--fe-radius-btn);"
											/>
										</div>
										<div>
											<label for="edit-color-{eater.id}" class="block text-xs font-semibold">
												Tag colour
											</label>
											<select
												id="edit-color-{eater.id}"
												name="avatarColor"
												class="mt-1 w-full border px-3 py-2 text-sm"
												style="background-color: var(--fe-bg); border-color: var(--fe-border); border-radius: var(--fe-radius-btn);"
											>
												{#each AVATAR_COLORS as c (c.hex)}
													<option value={c.hex} selected={c.hex.toLowerCase() === eater.avatarColor.toLowerCase()}>
														{c.label}
													</option>
												{/each}
											</select>
										</div>
									</div>
									<div>
										<label for="edit-notes-{eater.id}" class="block text-xs font-semibold">
											Notes
										</label>
										<input
											id="edit-notes-{eater.id}"
											name="notes"
											type="text"
											value={eater.notes}
											placeholder="e.g. Prefers food not touching"
											class="mt-1 w-full border px-3 py-2 text-sm"
											style="background-color: var(--fe-bg); border-color: var(--fe-border); border-radius: var(--fe-radius-btn);"
										/>
									</div>
									<div class="flex items-center gap-2">
										<button
											type="submit"
											class="fe-btn-primary cursor-pointer px-3.5 py-1.5 text-xs font-semibold"
										>
											Save changes
										</button>
										<button
											type="button"
											onclick={() => (editingEaterId = null)}
											class="fe-btn-secondary cursor-pointer px-3.5 py-1.5 text-xs font-semibold"
										>
											Cancel
										</button>
									</div>
								</form>
							{:else}
								<!-- Eater Header -->
								<div class="flex items-start justify-between gap-3">
									<div class="flex items-center gap-3.5">
										<span
											class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
											style="width: 2.25rem; height: 2.25rem; background-color: {eater.avatarColor || '#456482'};"
										>
											{eater.name.charAt(0).toUpperCase()}
										</span>
										<div>
											<h3 class="fe-display text-lg font-bold leading-snug">{eater.name}</h3>
											{#if eater.notes}
												<p class="text-xs" style="color: var(--fe-ink-muted);">{eater.notes}</p>
											{/if}
										</div>
									</div>

									<div class="flex items-center gap-1.5">
										<button
											type="button"
											onclick={() => (editingEaterId = eater.id)}
											class="fe-btn-secondary cursor-pointer p-1.5"
											title="Edit profile"
											aria-label="Edit {eater.name}"
										>
											<Pencil class="h-3.5 w-3.5" />
										</button>
										<form method="POST" action="?/deleteEater" use:enhance>
											<input type="hidden" name="eaterId" value={eater.id} />
											<button
												type="submit"
												class="fe-btn-secondary cursor-pointer p-1.5"
												title="Remove eater"
												aria-label="Remove {eater.name}"
											>
												<Trash2 class="h-3.5 w-3.5" />
											</button>
										</form>
									</div>
								</div>

								<!-- Existing Preference Chips -->
								<div class="mt-4 space-y-2.5">
									{#if allergies.length > 0}
										<div class="flex flex-wrap items-center gap-1.5">
											<span
												class="inline-flex items-center gap-1 text-[11px] font-semibold uppercase"
												style="color: var(--fe-allergy-fg);"
											>
												<ShieldAlert class="h-3.5 w-3.5" />
												Allergies:
											</span>
											{#each allergies as pref (pref.id)}
												<form method="POST" action="?/deletePreference" use:enhance class="inline">
													<input type="hidden" name="prefId" value={pref.id} />
													<span
														class="fe-pill inline-flex items-center gap-1 border px-2 py-0.5 text-xs font-semibold"
														style="background-color: var(--fe-allergy-bg); color: var(--fe-allergy-fg); border-color: var(--fe-allergy-border);"
													>
														{formatAllergenLabel(pref.value).toLowerCase()}
														<span class="opacity-75">· {pref.allergySeverity ?? 'severe'}</span>
														<button
															type="submit"
															class="cursor-pointer opacity-75 hover:opacity-100"
															aria-label="Remove allergy {pref.value}"
														>
															<X class="h-3 w-3" />
														</button>
													</span>
												</form>
											{/each}
										</div>
									{/if}

									{#if dislikes.length > 0 || textures.length > 0}
										<div class="flex flex-wrap items-center gap-1.5">
											<span
												class="inline-flex items-center gap-1 text-[11px] font-semibold uppercase"
												style="color: var(--fe-tweak-fg);"
											>
												<AlertTriangle class="h-3.5 w-3.5" />
												Avoids:
											</span>
											{#each [...dislikes, ...textures] as pref (pref.id)}
												<form method="POST" action="?/deletePreference" use:enhance class="inline">
													<input type="hidden" name="prefId" value={pref.id} />
													<span
														class="fe-pill inline-flex items-center gap-1 border px-2 py-0.5 text-xs font-medium"
														style="background-color: var(--fe-tweak-bg); color: var(--fe-tweak-fg); border-color: var(--fe-tweak-border);"
													>
														{pref.value}
														{#if pref.kind === 'texture_avoid'}
															<span class="opacity-70">(texture)</span>
														{/if}
														<button
															type="submit"
															class="cursor-pointer opacity-75 hover:opacity-100"
															aria-label="Remove {pref.value}"
														>
															<X class="h-3 w-3" />
														</button>
													</span>
												</form>
											{/each}
										</div>
									{/if}

									{#if safeFoods.length > 0}
										<div class="flex flex-wrap items-center gap-1.5">
											<span
												class="inline-flex items-center gap-1 text-[11px] font-semibold uppercase"
												style="color: var(--fe-safe-fg);"
											>
												<Heart class="h-3.5 w-3.5" />
												Safe foods:
											</span>
											{#each safeFoods as pref (pref.id)}
												<form method="POST" action="?/deletePreference" use:enhance class="inline">
													<input type="hidden" name="prefId" value={pref.id} />
													<span
														class="fe-pill inline-flex items-center gap-1 border px-2 py-0.5 text-xs font-medium"
														style="background-color: var(--fe-safe-bg); color: var(--fe-safe-fg); border-color: var(--fe-safe-border);"
													>
														{pref.value}
														<button
															type="submit"
															class="cursor-pointer opacity-75 hover:opacity-100"
															aria-label="Remove safe food {pref.value}"
														>
															<X class="h-3 w-3" />
														</button>
													</span>
												</form>
											{/each}
										</div>
									{/if}

									{#if eater.preferences.length === 0}
										<p class="text-xs italic" style="color: var(--fe-ink-muted);">
											No restrictions listed — eats everything!
										</p>
									{/if}
								</div>

								<!-- Quick Add Preference Form -->
								<div class="mt-4 border-t pt-4" style="border-color: var(--fe-border);">
									<form
										method="POST"
										action="?/addPreference"
										use:enhance
										class="flex flex-col gap-2 sm:flex-row"
									>
										<input type="hidden" name="eaterProfileId" value={eater.id} />
										<select
											name="kind"
											value={activeKind}
											onchange={(e) =>
												setPrefKind(
													eater.id,
													e.currentTarget.value as
														| 'allergy'
														| 'dislike'
														| 'texture_avoid'
														| 'safe_food'
												)}
											class="border px-2.5 py-1.5 text-xs font-semibold"
											style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
											aria-label="Preference type for {eater.name}"
										>
											<option value="allergy">Allergy</option>
											<option value="dislike">Dislike (soft)</option>
											<option value="texture_avoid">Avoid texture</option>
											<option value="safe_food">Safe food</option>
										</select>

										{#if activeKind === 'allergy'}
											<select
												name="allergySeverity"
												value={getAllergySeverity(eater.id)}
												onchange={(e) =>
													setAllergySeverity(eater.id, e.currentTarget.value as AllergySeverity)}
												class="border px-2 py-1.5 text-xs font-semibold"
												style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
												aria-label="Allergy severity for {eater.name}"
											>
												<option value="severe">Severe</option>
												<option value="moderate">Moderate</option>
												<option value="mild">Mild</option>
											</select>
										{/if}

										<input
											name="value"
											type="text"
											required
											list="canonical-ingredients-list"
											placeholder={activeKind === 'allergy'
												? 'e.g. dairy, peanuts'
												: activeKind === 'texture_avoid'
													? 'e.g. creamy, chunky'
													: 'e.g. mushrooms, pasta'}
											class="flex-1 border px-3 py-1.5 text-xs outline-none"
											style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
										/>

										<button
											type="submit"
											class="fe-btn-secondary inline-flex cursor-pointer items-center justify-center gap-1 px-3 py-1.5 text-xs font-semibold"
										>
											<Plus class="h-3.5 w-3.5" />
											Add
										</button>
									</form>

									<!-- 1-click quick preset chips -->
									<div class="mt-2.5 flex flex-wrap items-center gap-1.5">
										<span class="text-[11px]" style="color: var(--fe-ink-muted);">Quick add:</span>
										{#each QUICK_PRESETS[activeKind] as preset (preset)}
											<form method="POST" action="?/addPreference" use:enhance class="inline">
												<input type="hidden" name="eaterProfileId" value={eater.id} />
												<input type="hidden" name="kind" value={activeKind} />
												<input type="hidden" name="value" value={preset} />
												{#if activeKind === 'allergy'}
													<input
														type="hidden"
														name="allergySeverity"
														value={getAllergySeverity(eater.id)}
													/>
												{/if}
												<button
													type="submit"
													class="cursor-pointer border px-2 py-0.5 text-[11px] transition-colors hover:opacity-80"
													style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink-muted); border-radius: var(--fe-radius-pill);"
												>
													+ {activeKind === 'allergy' ? formatAllergenLabel(preset).toLowerCase() : preset}
												</button>
											</form>
										{/each}
									</div>
								</div>
							{/if}
						</article>
					{/each}
				</div>
			{/if}

			<!-- Add New Eater Profile Form -->
			<form method="POST" action="?/createEater" use:enhance class="fe-surface space-y-4 p-5 sm:p-6">
				<h3 class="fe-display text-lg font-bold">Add someone to your table</h3>

				<div class="grid gap-3.5 sm:grid-cols-2">
					<div class="space-y-1">
						<label for="eater-name" class="block text-xs font-semibold">Name</label>
						<input
							id="eater-name"
							name="name"
							type="text"
							required
							placeholder="e.g. Leo (6)"
							class="w-full border px-3 py-2 text-sm outline-none"
							style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
						/>
					</div>

					<div class="space-y-1">
						<span class="block text-xs font-semibold">Tag colour</span>
						<input type="hidden" name="avatarColor" value={selectedColor} />
						<div class="flex items-center gap-2 pt-1.5">
							{#each AVATAR_COLORS as color (color.hex)}
								<button
									type="button"
									onclick={() => (selectedColor = color.hex)}
									class="h-7 w-7 cursor-pointer rounded-full border-2 transition-transform"
									style="background-color: {color.hex}; border-color: {selectedColor === color.hex
										? 'var(--fe-ink)'
										: 'transparent'}; transform: scale({selectedColor === color.hex ? 1.1 : 1});"
									title={color.label}
									aria-label="Select colour {color.label}"
								></button>
							{/each}
						</div>
					</div>
				</div>

				<div class="space-y-1">
					<label for="eater-notes" class="block text-xs font-semibold">
						Sensory or mealtime notes (optional)
					</label>
					<input
						id="eater-notes"
						name="notes"
						type="text"
						placeholder="e.g. Prefers sauce on the side, likes crunchy textures"
						class="w-full border px-3 py-2 text-sm outline-none"
						style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
					/>
				</div>

				<button
					type="submit"
					class="fe-btn-primary inline-flex cursor-pointer items-center gap-1.5 px-4 py-2 text-sm font-semibold"
				>
					<Plus class="h-4 w-4" />
					Add eater profile
				</button>
			</form>
		</section>

		<!-- RIGHT (5 cols): MEMBERS, INVITES & SETTINGS -->
		<aside class="space-y-6 lg:col-span-5">
			<!-- Household Members -->
			<div class="fe-surface p-5 sm:p-6">
				<h2 class="fe-display text-xl font-bold">Household members</h2>
				<p class="mt-1 text-xs" style="color: var(--fe-ink-muted);">
					Signed-in adults or partners who share recipes, meal plans, and shopping lists.
				</p>

				<ul class="mt-4 divide-y" style="border-color: var(--fe-border);">
					{#each data.members as member (member.userId)}
						<li
							class="flex items-center justify-between gap-3 py-3"
							style="border-color: var(--fe-border);"
						>
							<div class="min-w-0">
								<p class="truncate text-sm font-semibold">
									{member.name}
									{#if member.userId === data.currentUserId}
										<span class="text-xs font-normal" style="color: var(--fe-ink-muted);">
											(you)
										</span>
									{/if}
								</p>
								<p class="truncate text-xs" style="color: var(--fe-ink-muted);">{member.email}</p>
							</div>

							<div class="flex shrink-0 items-center gap-2">
								<span
									class="fe-pill border px-2 py-0.5 text-[11px] font-semibold capitalize"
									style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink-muted);"
								>
									{member.role}
								</span>

								{#if isOwner && member.userId !== data.currentUserId}
									<form method="POST" action="?/updateMemberRole" use:enhance>
										<input type="hidden" name="userId" value={member.userId} />
										<input
											type="hidden"
											name="role"
											value={member.role === 'owner' ? 'member' : 'owner'}
										/>
										<button
											type="submit"
											class="cursor-pointer text-xs font-medium underline"
											style="color: var(--fe-primary);"
										>
											{member.role === 'owner' ? 'Make member' : 'Make owner'}
										</button>
									</form>

									<form method="POST" action="?/removeMember" use:enhance>
										<input type="hidden" name="userId" value={member.userId} />
										<button
											type="submit"
											class="cursor-pointer p-1 opacity-70 hover:opacity-100"
											title="Remove member"
											aria-label="Remove {member.name}"
										>
											<X class="h-3.5 w-3.5" />
										</button>
									</form>
								{/if}
							</div>
						</li>
					{/each}
				</ul>
			</div>

			<!-- Invites & Settings (Owner Controls Cleanly Gated — Never a Raw 403) -->
			<div class="fe-surface space-y-5 p-5 sm:p-6">
				<div class="flex items-start justify-between gap-3">
					<div>
						<h2 class="fe-display text-xl font-bold">Invite someone</h2>
						<p class="mt-1 text-xs" style="color: var(--fe-ink-muted);">
							Share a link or email invite so a partner or co-parent can join this household.
						</p>
					</div>
				</div>

				{#if isOwner}
					<!-- Generate Link -->
					<form method="POST" action="?/createInvite" use:enhance>
						<button
							type="submit"
							class="fe-btn-primary inline-flex w-full cursor-pointer items-center justify-center gap-2 px-4 py-2 text-sm font-semibold"
						>
							<UserPlus class="h-4 w-4" />
							Generate 7-day invite link
						</button>
					</form>

					<!-- Email Invite (Resend / Dev Console) -->
					<form
						method="POST"
						action="?/emailInvite"
						use:enhance
						class="space-y-2 border-t pt-4"
						style="border-color: var(--fe-border);"
					>
						<label for="invite-email" class="block text-xs font-semibold">
							Or send invite by email
						</label>
						<div class="flex gap-2">
							<input
								id="invite-email"
								name="email"
								type="email"
								required
								placeholder="partner@example.com"
								class="flex-1 border px-3 py-2 text-xs outline-none"
								style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
							/>
							<button
								type="submit"
								class="fe-btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-3 py-2 text-xs font-semibold"
							>
								<Mail class="h-3.5 w-3.5" />
								Send
							</button>
						</div>
					</form>

					<!-- Active Invite Codes -->
					{#if data.invites.length > 0}
						<div class="space-y-2 border-t pt-4" style="border-color: var(--fe-border);">
							<p class="text-xs font-semibold tracking-wide uppercase" style="color: var(--fe-ink-muted);">
								Active invites
							</p>
							{#each data.invites as invite (invite.id)}
								<div
									class="flex items-center justify-between gap-2 border px-3 py-2.5 text-xs"
									style="background-color: var(--fe-bg); border-color: var(--fe-border); border-radius: var(--fe-radius-btn);"
								>
									<div>
										<p class="fe-mono font-bold">{invite.code}</p>
										<p class="text-[11px]" style="color: var(--fe-ink-muted);">
											{invite.useCount}/{invite.maxUses} used · expires {formatDate(invite.expiresAt)}
										</p>
									</div>

									<div class="flex items-center gap-1.5">
										<button
											type="button"
											onclick={() => copyInviteLink(invite.code)}
											class="fe-btn-secondary inline-flex cursor-pointer items-center gap-1 px-2.5 py-1 text-[11px] font-semibold"
										>
											{#if copiedCode === invite.code}
												<Check class="h-3 w-3" />
												Copied
											{:else}
												<Copy class="h-3 w-3" />
												Copy link
											{/if}
										</button>

										<form method="POST" action="?/revokeInvite" use:enhance>
											<input type="hidden" name="inviteId" value={invite.id} />
											<button
												type="submit"
												class="cursor-pointer px-1.5 py-1 text-[11px] font-semibold underline"
												style="color: var(--fe-accent);"
											>
												Revoke
											</button>
										</form>
									</div>
								</div>
							{/each}
						</div>
					{/if}

					<!-- Rename Household -->
					<form
						method="POST"
						action="?/renameHousehold"
						use:enhance
						class="space-y-2 border-t pt-4"
						style="border-color: var(--fe-border);"
					>
						<label for="rename-hh" class="block text-xs font-semibold">Rename household</label>
						<div class="flex gap-2">
							<input
								id="rename-hh"
								name="name"
								type="text"
								required
								value={data.activeHousehold?.name ?? ''}
								class="flex-1 border px-3 py-2 text-xs outline-none"
								style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
							/>
							<button
								type="submit"
								class="fe-btn-secondary cursor-pointer px-3 py-2 text-xs font-semibold"
							>
								Save
							</button>
						</div>
					</form>
				{:else}
					<p
						class="border px-3.5 py-3 text-xs leading-relaxed"
						style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink-muted); border-radius: var(--fe-radius-btn);"
					>
						Only household owners can generate invite codes or manage membership settings. You can
						freely edit eater profiles, recipes, meal plans, and shopping lists.
					</p>
				{/if}
			</div>
		</aside>
	</div>

	<datalist id="canonical-ingredients-list">
		{#each data.canonicalIngredients as ing (ing.id)}
			<option value={ing.name}></option>
		{/each}
	</datalist>
</div>
