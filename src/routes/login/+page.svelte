<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let submitting = $state(false);
</script>

<svelte:head>
	<title>Log In — Fussy Eater Club</title>
</svelte:head>

<div class="mx-auto max-w-md px-5 py-14 sm:px-8">
	<div class="mb-7 space-y-1.5">
		<p class="text-xs font-semibold tracking-[0.14em] uppercase" style="color: var(--fe-secondary);">
			Welcome back
		</p>
		<h1 class="fe-display text-3xl font-bold">Log in</h1>
		<p class="text-sm" style="color: var(--fe-ink-muted);">
			Access your household’s recipes, eater profiles, and weekly meal plan.
		</p>
	</div>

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
		<input type="hidden" name="next" value={data.next} />

		<div class="space-y-1.5">
			<label for="email" class="block text-sm font-semibold">Email address</label>
			<input
				id="email"
				name="email"
				type="email"
				required
				autocomplete="email"
				value={form?.email ?? ''}
				placeholder="you@example.com"
				class="w-full border px-3.5 py-2.5 text-sm outline-none"
				style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
			/>
		</div>

		<div class="space-y-1.5">
			<div class="flex items-center justify-between">
				<label for="password" class="block text-sm font-semibold">Password</label>
				<a
					href="/reset-password"
					class="text-xs font-medium underline underline-offset-4"
					style="color: var(--fe-primary);"
				>
					Forgot password?
				</a>
			</div>
			<input
				id="password"
				name="password"
				type="password"
				required
				autocomplete="current-password"
				class="w-full border px-3.5 py-2.5 text-sm outline-none"
				style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
			/>
		</div>

		<button
			type="submit"
			disabled={submitting}
			class="fe-btn-primary w-full cursor-pointer px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
		>
			{submitting ? 'Signing in...' : 'Log in'}
		</button>
	</form>

	{#if data.isLocalDev}
		<div
			class="mt-5 border px-4 py-3 text-xs"
			style="background-color: var(--fe-bg-subtle); border-color: var(--fe-border); color: var(--fe-ink-muted); border-radius: var(--fe-radius-card);"
		>
			<strong style="color: var(--fe-ink);">Local demo login:</strong>
			<span class="fe-mono">demo@fussyeater.club</span> / <span class="fe-mono">fussy1234</span>
		</div>
	{/if}

	<p class="mt-5 text-center text-sm" style="color: var(--fe-ink-muted);">
		New to Fussy Eater Club?
		<a
			href="/register"
			class="font-semibold underline underline-offset-4"
			style="color: var(--fe-primary);"
		>
			Start a household
		</a>
	</p>
</div>
