<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData } from './$types';

	let { form }: { form: ActionData } = $props();
	let submitting = $state(false);
</script>

<svelte:head>
	<title>Reset Password — Fussy Eater Club</title>
</svelte:head>

<div class="mx-auto max-w-md px-5 py-14 sm:px-8">
	<div class="mb-7 space-y-1.5">
		<p class="text-xs font-semibold tracking-[0.14em] uppercase" style="color: var(--fe-secondary);">
			Account recovery
		</p>
		<h1 class="fe-display text-3xl font-bold">Reset your password</h1>
		<p class="text-sm" style="color: var(--fe-ink-muted);">
			Enter your email address and we’ll send a one-hour reset link.
		</p>
	</div>

	{#if form?.error}
		<div
			class="mb-5 border px-4 py-3 text-sm font-medium"
			style="background-color: var(--fe-allergy-bg); border-color: var(--fe-allergy-border); color: var(--fe-allergy-fg); border-radius: var(--fe-radius-card);"
		>
			{form.error}
		</div>
	{/if}

	{#if form?.sent}
		<div
			class="fe-surface space-y-3 p-6"
			style="background-color: var(--fe-safe-bg); border-color: var(--fe-safe-border); color: var(--fe-safe-fg);"
		>
			<p class="font-semibold">Check your inbox</p>
			<p class="text-sm">
				If an account exists for that address, a password reset link is on its way.
			</p>
			{#if form.devResetLink}
				<p class="border-t pt-3 text-xs" style="border-color: var(--fe-safe-border);">
					<strong>Dev preview (Resend key not set):</strong>
					<a href={form.devResetLink} class="ml-1 font-semibold underline">Open reset link &rarr;</a>
				</p>
			{/if}
		</div>
	{:else}
		<form
			method="POST"
			use:enhance={() => {
				submitting = true;
				return async ({ update }) => {
					submitting = false;
					await update();
				};
			}}
			class="fe-surface space-y-5 p-6"
		>
			<div class="space-y-1.5">
				<label for="email" class="block text-sm font-semibold">Email address</label>
				<input
					id="email"
					name="email"
					type="email"
					required
					autocomplete="email"
					placeholder="you@example.com"
					class="w-full border px-3.5 py-2.5 text-sm outline-none"
					style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
				/>
			</div>

			<button
				type="submit"
				disabled={submitting}
				class="fe-btn-primary w-full cursor-pointer px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
			>
				{submitting ? 'Sending link...' : 'Send reset link'}
			</button>
		</form>
	{/if}

	<p class="mt-5 text-center text-sm" style="color: var(--fe-ink-muted);">
		<a href="/login" class="font-semibold underline underline-offset-4" style="color: var(--fe-primary);">
			Back to log in
		</a>
	</p>
</div>
