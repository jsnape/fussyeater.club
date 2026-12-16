<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let mode = $state<'create' | 'join'>('create');
	let submitting = $state(false);

	$effect(() => {
		const initialMode = form?.values?.mode ?? (data.inviteCode ? 'join' : 'create');
		mode = initialMode === 'join' ? 'join' : 'create';
	});
</script>

<svelte:head>
	<title>Create Account — Fussy Eater Club</title>
</svelte:head>

<div class="mx-auto max-w-lg px-5 py-14 sm:px-8">
	<div class="mb-7 space-y-1.5">
		<p class="text-xs font-semibold tracking-[0.14em] uppercase" style="color: var(--fe-secondary);">
			Get started
		</p>
		<h1 class="fe-display text-3xl font-bold">Create your account</h1>
		<p class="text-sm" style="color: var(--fe-ink-muted);">
			Start a fresh household kitchen or join one with an invite code.
		</p>
	</div>

	{#if data.invitedHouseholdName}
		<div
			class="mb-5 border px-4 py-3 text-sm"
			style="background-color: var(--fe-safe-bg); border-color: var(--fe-safe-border); color: var(--fe-safe-fg); border-radius: var(--fe-radius-card);"
		>
			You’re joining <strong>{data.invitedHouseholdName}</strong> with invite code
			<span class="fe-mono font-semibold">{data.inviteCode}</span>.
		</div>
	{/if}

	{#if form?.error}
		<div
			class="mb-5 border px-4 py-3 text-sm font-medium"
			style="background-color: var(--fe-allergy-bg); border-color: var(--fe-allergy-border); color: var(--fe-allergy-fg); border-radius: var(--fe-radius-card);"
			role="alert"
		>
			{form.error}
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
		class="fe-surface space-y-5 p-6 sm:p-7"
	>
		<div class="space-y-1.5">
			<label for="name" class="block text-sm font-semibold">Your name</label>
			<input
				id="name"
				name="name"
				type="text"
				required
				autocomplete="name"
				value={form?.values?.name ?? ''}
				placeholder="e.g. Alex"
				class="w-full border px-3.5 py-2.5 text-sm outline-none"
				style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
			/>
		</div>

		<div class="space-y-1.5">
			<label for="email" class="block text-sm font-semibold">Email address</label>
			<input
				id="email"
				name="email"
				type="email"
				required
				autocomplete="email"
				value={form?.values?.email ?? ''}
				placeholder="you@example.com"
				class="w-full border px-3.5 py-2.5 text-sm outline-none"
				style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
			/>
		</div>

		<div class="space-y-1.5">
			<label for="password" class="block text-sm font-semibold">Password</label>
			<input
				id="password"
				name="password"
				type="password"
				required
				minlength="8"
				autocomplete="new-password"
				placeholder="At least 8 characters"
				class="w-full border px-3.5 py-2.5 text-sm outline-none"
				style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
			/>
		</div>

		<!-- Household setup mode -->
		<fieldset class="space-y-3 border-t pt-5" style="border-color: var(--fe-border);">
			<legend class="text-sm font-semibold">Household setup</legend>
			<input type="hidden" name="mode" value={mode} />

			<div class="grid grid-cols-2 gap-2.5">
				<button
					type="button"
					onclick={() => (mode = 'create')}
					class="cursor-pointer border px-3 py-2.5 text-left text-xs font-semibold transition-colors"
					style="border-radius: var(--fe-radius-btn); {mode === 'create'
						? 'background-color: var(--fe-primary); color: var(--fe-primary-fg); border-color: var(--fe-primary);'
						: 'background-color: var(--fe-bg); color: var(--fe-ink); border-color: var(--fe-border);'}"
				>
					Create a new household
				</button>
				<button
					type="button"
					onclick={() => (mode = 'join')}
					class="cursor-pointer border px-3 py-2.5 text-left text-xs font-semibold transition-colors"
					style="border-radius: var(--fe-radius-btn); {mode === 'join'
						? 'background-color: var(--fe-primary); color: var(--fe-primary-fg); border-color: var(--fe-primary);'
						: 'background-color: var(--fe-bg); color: var(--fe-ink); border-color: var(--fe-border);'}"
				>
					Join with invite code
				</button>
			</div>

			{#if mode === 'create'}
				<div class="space-y-1.5 pt-1">
					<label for="householdName" class="block text-sm font-semibold">Household name</label>
					<input
						id="householdName"
						name="householdName"
						type="text"
						required
						value={form?.values?.householdName ?? ''}
						placeholder="e.g. The Snape Kitchen"
						class="w-full border px-3.5 py-2.5 text-sm outline-none"
						style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
					/>
				</div>
			{:else}
				<div class="space-y-1.5 pt-1">
					<label for="inviteCode" class="block text-sm font-semibold">Invite code</label>
					<input
						id="inviteCode"
						name="inviteCode"
						type="text"
						required
						value={form?.values?.inviteCode ?? data.inviteCode}
						placeholder="e.g. K7MP-4N9Q"
						class="fe-mono w-full border px-3.5 py-2.5 text-sm uppercase outline-none"
						style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
					/>
				</div>
			{/if}
		</fieldset>

		<button
			type="submit"
			disabled={submitting}
			class="fe-btn-primary w-full cursor-pointer px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
		>
			{submitting ? 'Creating account...' : 'Create account'}
		</button>
	</form>

	<p class="mt-5 text-center text-sm" style="color: var(--fe-ink-muted);">
		Already have an account?
		<a href="/login" class="font-semibold underline underline-offset-4" style="color: var(--fe-primary);">
			Log in
		</a>
	</p>
</div>
