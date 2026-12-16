<script lang="ts">
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<svelte:head>
	<title>Join Household — Fussy Eater Club</title>
</svelte:head>

<div class="mx-auto max-w-md px-5 py-14 sm:px-8">
	{#if !data.valid}
		<div class="fe-surface space-y-3 p-6">
			<p class="text-xs font-semibold tracking-wider uppercase" style="color: var(--fe-accent);">
				Invite unavailable
			</p>
			<h1 class="fe-display text-2xl font-bold">This invite code isn’t active</h1>
			<p class="text-sm" style="color: var(--fe-ink-muted);">
				The code <span class="fe-mono font-semibold">{data.code}</span> may have expired, reached its
				usage limit, or been revoked by the household owner.
			</p>
			<div class="pt-2">
				<a href="/register" class="fe-btn-primary inline-block px-4 py-2 text-sm font-semibold">
					Start your own household
				</a>
			</div>
		</div>
	{:else}
		<div class="fe-surface space-y-5 p-6 sm:p-7">
			<div class="space-y-1.5">
				<p
					class="text-xs font-semibold tracking-[0.14em] uppercase"
					style="color: var(--fe-secondary);"
				>
					Household invitation
				</p>
				<h1 class="fe-display text-2xl font-bold">Join {data.householdName}</h1>
				<p class="text-sm" style="color: var(--fe-ink-muted);">
					Share recipes, eater profiles, weekly dinner plans, and shopping lists together.
				</p>
			</div>

			{#if form?.error}
				<div
					class="border px-4 py-3 text-sm font-medium"
					style="background-color: var(--fe-allergy-bg); border-color: var(--fe-allergy-border); color: var(--fe-allergy-fg); border-radius: var(--fe-radius-card);"
				>
					{form.error}
				</div>
			{/if}

			{#if data.user}
				<form method="POST" class="space-y-3">
					<p class="text-sm" style="color: var(--fe-ink-muted);">
						Signed in as <strong style="color: var(--fe-ink);">{data.user.name}</strong> ({data.user
							.email}).
					</p>
					<button
						type="submit"
						class="fe-btn-primary w-full cursor-pointer px-4 py-2.5 text-sm font-semibold"
					>
						Join {data.householdName}
					</button>
				</form>
			{:else}
				<div class="flex flex-col gap-2.5">
					<a
						href="/register?invite={encodeURIComponent(data.code)}"
						class="fe-btn-primary px-4 py-2.5 text-center text-sm font-semibold"
					>
						Create account &amp; join
					</a>
					<a
						href="/login?next={encodeURIComponent(`/join/${data.code}`)}"
						class="fe-btn-secondary px-4 py-2.5 text-center text-sm font-semibold"
					>
						Log in to existing account
					</a>
				</div>
			{/if}
		</div>
	{/if}
</div>
