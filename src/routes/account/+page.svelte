<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData, PageData } from './$types';
	import { User, KeyRound, Users, ShieldCheck, ArrowRight } from '@lucide/svelte';

	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<svelte:head>
	<title>Account Settings — Fussy Eater Club</title>
</svelte:head>

<div class="mx-auto max-w-3xl space-y-8 px-5 py-10 sm:px-8">
	<div class="space-y-1 border-b pb-6" style="border-color: var(--fe-border);">
		<p class="text-xs font-semibold tracking-[0.14em] uppercase" style="color: var(--fe-secondary);">
			Account settings
		</p>
		<h1 class="fe-display text-3xl font-bold">{data.user.name}</h1>
		<p class="fe-mono text-xs" style="color: var(--fe-ink-muted);">{data.user.email}</p>
	</div>

	<!-- PROFILE FORM -->
	<section class="fe-surface space-y-4 p-6">
		<div class="flex items-center gap-2 border-b pb-3" style="border-color: var(--fe-border);">
			<User class="h-4 w-4" style="color: var(--fe-primary);" />
			<h2 class="fe-display text-lg font-bold">Profile</h2>
		</div>

		{#if form?.profileError}
			<p
				class="border px-3.5 py-2.5 text-xs font-semibold"
				style="background-color: var(--fe-allergy-bg); border-color: var(--fe-allergy-border); color: var(--fe-allergy-fg); border-radius: var(--fe-radius-btn);"
				role="alert"
			>
				{form.profileError}
			</p>
		{/if}
		{#if form?.profileSaved}
			<p
				class="border px-3.5 py-2.5 text-xs font-semibold"
				style="background-color: var(--fe-safe-bg); border-color: var(--fe-safe-border); color: var(--fe-safe-fg); border-radius: var(--fe-radius-btn);"
			>
				Display name updated.
			</p>
		{/if}

		<form method="POST" action="?/updateProfile" use:enhance class="space-y-4">
			<div class="grid gap-4 sm:grid-cols-2">
				<div class="space-y-1.5">
					<label for="account-name" class="block text-xs font-semibold uppercase" style="color: var(--fe-ink-muted);">
						Display name
					</label>
					<input
						id="account-name"
						name="name"
						type="text"
						required
						minlength="2"
						maxlength="80"
						value={data.user.name}
						class="w-full border px-3 py-2 text-sm outline-none"
						style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
					/>
				</div>

				<div class="space-y-1.5">
					<span class="block text-xs font-semibold uppercase" style="color: var(--fe-ink-muted);">
						Email address
					</span>
					<input
						type="email"
						value={data.user.email}
						disabled
						class="fe-mono w-full border px-3 py-2 text-sm opacity-70"
						style="background-color: var(--fe-bg-subtle); border-color: var(--fe-border); color: var(--fe-ink-muted); border-radius: var(--fe-radius-btn);"
					/>
				</div>
			</div>

			<button type="submit" class="fe-btn-primary cursor-pointer px-4 py-2 text-xs font-semibold">
				Save profile
			</button>
		</form>
	</section>

	<!-- CHANGE PASSWORD FORM -->
	<section class="fe-surface space-y-4 p-6">
		<div class="flex items-center gap-2 border-b pb-3" style="border-color: var(--fe-border);">
			<KeyRound class="h-4 w-4" style="color: var(--fe-primary);" />
			<h2 class="fe-display text-lg font-bold">Change password</h2>
		</div>

		{#if form?.passwordError}
			<p
				class="border px-3.5 py-2.5 text-xs font-semibold"
				style="background-color: var(--fe-allergy-bg); border-color: var(--fe-allergy-border); color: var(--fe-allergy-fg); border-radius: var(--fe-radius-btn);"
				role="alert"
			>
				{form.passwordError}
			</p>
		{/if}
		{#if form?.passwordSaved}
			<p
				class="border px-3.5 py-2.5 text-xs font-semibold"
				style="background-color: var(--fe-safe-bg); border-color: var(--fe-safe-border); color: var(--fe-safe-fg); border-radius: var(--fe-radius-btn);"
			>
				Password updated. Any other signed-in devices have been signed out.
			</p>
		{/if}

		<form
			method="POST"
			action="?/changePassword"
			use:enhance={() => {
				return async ({ update }) => {
					await update({ reset: true });
				};
			}}
			class="space-y-4"
		>
			<div class="space-y-1.5">
				<label for="current-password" class="block text-xs font-semibold uppercase" style="color: var(--fe-ink-muted);">
					Current password
				</label>
				<input
					id="current-password"
					name="currentPassword"
					type="password"
					required
					autocomplete="current-password"
					class="w-full max-w-md border px-3 py-2 text-sm outline-none"
					style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
				/>
			</div>

			<div class="grid gap-4 sm:grid-cols-2">
				<div class="space-y-1.5">
					<label for="new-password" class="block text-xs font-semibold uppercase" style="color: var(--fe-ink-muted);">
						New password (8+ chars)
					</label>
					<input
						id="new-password"
						name="newPassword"
						type="password"
						required
						minlength="8"
						autocomplete="new-password"
						class="w-full border px-3 py-2 text-sm outline-none"
						style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
					/>
				</div>

				<div class="space-y-1.5">
					<label for="confirm-password" class="block text-xs font-semibold uppercase" style="color: var(--fe-ink-muted);">
						Confirm new password
					</label>
					<input
						id="confirm-password"
						name="confirmPassword"
						type="password"
						required
						minlength="8"
						autocomplete="new-password"
						class="w-full border px-3 py-2 text-sm outline-none"
						style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink); border-radius: var(--fe-radius-btn);"
					/>
				</div>
			</div>

			<button type="submit" class="fe-btn-secondary cursor-pointer px-4 py-2 text-xs font-semibold">
				Update password
			</button>
		</form>
	</section>

	<!-- HOUSEHOLDS & ADMIN SHORTCUTS -->
	<section class="fe-surface space-y-4 p-6">
		<div class="flex items-center justify-between border-b pb-3" style="border-color: var(--fe-border);">
			<span class="inline-flex items-center gap-2">
				<Users class="h-4 w-4" style="color: var(--fe-primary);" />
				<h2 class="fe-display text-lg font-bold">Your households</h2>
			</span>
			<a
				href="/household"
				class="inline-flex items-center gap-1 text-xs font-semibold underline underline-offset-4"
				style="color: var(--fe-primary);"
			>
				Manage household
				<ArrowRight class="h-3.5 w-3.5" />
			</a>
		</div>

		<ul class="divide-y text-sm" style="border-color: var(--fe-border);">
			{#each data.households as hh (hh.id)}
				<li class="flex items-center justify-between py-2.5" style="border-color: var(--fe-border);">
					<span class="font-semibold">
						{hh.name}
						{#if data.activeHousehold?.id === hh.id}
							<span
								class="fe-pill ml-2 border px-2 py-0.5 text-[11px] font-semibold"
								style="background-color: var(--fe-safe-bg); color: var(--fe-safe-fg); border-color: var(--fe-safe-border);"
							>
								Active
							</span>
						{/if}
					</span>
					<span class="fe-mono text-xs capitalize" style="color: var(--fe-ink-muted);">
						{hh.role}
					</span>
				</li>
			{/each}
		</ul>

		{#if data.user.role === 'admin'}
			<div
				class="flex items-center justify-between border-t pt-4 text-xs"
				style="border-color: var(--fe-border);"
			>
				<span class="inline-flex items-center gap-1.5 font-semibold" style="color: var(--fe-secondary);">
					<ShieldCheck class="h-4 w-4" />
					Administrator tools
				</span>
				<div class="flex gap-4">
					<a href="/admin/ingredients" class="font-semibold underline" style="color: var(--fe-primary);">
						Canonical ingredients
					</a>
					<a href="/admin/ingredients/unmapped" class="font-semibold underline" style="color: var(--fe-primary);">
						Unmapped triage
					</a>
				</div>
			</div>
		{/if}
	</section>
</div>
