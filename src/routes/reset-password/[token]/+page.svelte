<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let submitting = $state(false);
</script>

<svelte:head>
	<title>Set New Password — Fussy Eater Club</title>
</svelte:head>

<div class="mx-auto max-w-md px-5 py-14 sm:px-8">
	<h1 class="fe-display text-3xl font-bold">Choose a new password</h1>

	{#if !data.valid}
		<div
			class="mt-6 border p-5 text-sm"
			style="background-color: var(--fe-allergy-bg); border-color: var(--fe-allergy-border); color: var(--fe-allergy-fg); border-radius: var(--fe-radius-card);"
		>
			<p class="font-semibold">This reset link is no longer valid.</p>
			<p class="mt-1">Reset links expire after one hour and can only be used once.</p>
			<a href="/reset-password" class="mt-3 inline-block font-semibold underline">
				Request a fresh link
			</a>
		</div>
	{:else}
		{#if form?.error}
			<div
				class="mt-5 border px-4 py-3 text-sm font-medium"
				style="background-color: var(--fe-allergy-bg); border-color: var(--fe-allergy-border); color: var(--fe-allergy-fg); border-radius: var(--fe-radius-card);"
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
			class="fe-surface mt-6 space-y-5 p-6"
		>
			<div class="space-y-1.5">
				<label for="password" class="block text-sm font-semibold">New password</label>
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

			<button
				type="submit"
				disabled={submitting}
				class="fe-btn-primary w-full cursor-pointer px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
			>
				{submitting ? 'Updating...' : 'Update password & sign in'}
			</button>
		</form>
	{/if}
</div>
