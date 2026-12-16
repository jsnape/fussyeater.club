<script lang="ts">
	import '../app.css';
	import type { Snippet } from 'svelte';
	import type { LayoutData } from './$types';
	import { page } from '$app/state';
	import { Menu, X, LogOut, Users } from '@lucide/svelte';
	import MobileTabBar from '#lib/components/MobileTabBar.svelte';

	let { data, children }: { data: LayoutData; children: Snippet } = $props();

	let mobileMenuOpen = $state(false);

	const isDesignLab = $derived(page.url.pathname.startsWith('/design-lab'));
	const currentPath = $derived(page.url.pathname);

	const navItems = [
		{ href: '/recipes', label: 'Recipes' },
		{ href: '/planner', label: 'Planner' },
		{ href: '/shopping', label: 'Shopping' },
		{ href: '/household', label: 'Household' }
	];

	function isActive(href: string): boolean {
		return currentPath === href || currentPath.startsWith(`${href}/`);
	}
</script>

<svelte:head>
	<title>Fussy Eater Club — Allergy-Aware &amp; Sensory-Friendly Meal Planning</title>
</svelte:head>

{#if isDesignLab}
	{@render children()}
{:else}
	<div
		data-theme="soft-summer"
		data-radius="crisp"
		data-surface="hairline"
		class="flex min-h-screen flex-col"
		style="background-color: var(--fe-bg); color: var(--fe-ink);"
	>
		<!-- SITE HEADER -->
		<header
			class="sticky top-0 z-30 border-b"
			style="background-color: var(--fe-surface); border-color: var(--fe-border);"
		>
			<div class="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
				<a
					href="/"
					class="flex items-baseline gap-2"
					onclick={() => (mobileMenuOpen = false)}
				>
					<span class="fe-display text-xl font-bold tracking-tight" style="color: var(--fe-ink);">
						Fussy Eater
					</span>
					<span
						class="text-xs font-semibold tracking-wider uppercase"
						style="color: var(--fe-accent);"
					>
						Club
					</span>
				</a>

				<!-- Desktop nav -->
				<nav class="hidden items-center gap-7 text-sm font-medium md:flex">
					{#each navItems as item (item.href)}
						<a
							href={item.href}
							class="border-b-2 py-1 transition-colors"
							style={isActive(item.href)
								? 'color: var(--fe-ink); border-color: var(--fe-primary); font-weight: 600;'
								: 'color: var(--fe-ink-muted); border-color: transparent;'}
						>
							{item.label}
						</a>
					{/each}
				</nav>

				<!-- Desktop account controls -->
				<div class="hidden items-center gap-3.5 text-sm md:flex">
					{#if data.user}
						{#if data.activeHousehold}
							<a
								href="/household"
								class="fe-pill inline-flex items-center gap-1.5 border px-2.5 py-1 text-xs font-semibold transition-colors hover:opacity-90"
								style="background-color: var(--fe-bg); border-color: var(--fe-border); color: var(--fe-ink);"
								title="Manage household & eater profiles"
							>
								<Users class="h-3.5 w-3.5" style="color: var(--fe-primary);" />
								<span>{data.activeHousehold.name}</span>
							</a>
						{/if}

						<a
							href="/account"
							class="text-xs font-medium hover:underline"
							style="color: var(--fe-ink-muted);"
							title="Account settings"
						>
							{data.user.name}
						</a>

						<form method="POST" action="/logout">
							<button
								type="submit"
								class="fe-btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
							>
								<LogOut class="h-3.5 w-3.5" />
								Sign out
							</button>
						</form>
					{:else}
						<a
							href="/login"
							class="font-medium hover:underline"
							style="color: var(--fe-ink-muted);"
						>
							Log in
						</a>
						<a
							href="/register"
							class="fe-btn-primary px-4 py-2 text-sm font-semibold"
						>
							Start household
						</a>
					{/if}
				</div>

				<!-- Mobile menu toggle -->
				<button
					type="button"
					class="fe-btn-secondary cursor-pointer p-2 md:hidden"
					onclick={() => (mobileMenuOpen = !mobileMenuOpen)}
					aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
					aria-expanded={mobileMenuOpen}
				>
					{#if mobileMenuOpen}
						<X class="h-5 w-5" />
					{:else}
						<Menu class="h-5 w-5" />
					{/if}
				</button>
			</div>

			<!-- Mobile navigation drawer -->
			{#if mobileMenuOpen}
				<div
					class="border-t px-5 py-4 md:hidden"
					style="background-color: var(--fe-surface); border-color: var(--fe-border);"
				>
					<nav class="flex flex-col gap-2 text-sm">
						{#each navItems as item (item.href)}
							<a
								href={item.href}
								onclick={() => (mobileMenuOpen = false)}
								class="px-2 py-2 font-medium"
								style={isActive(item.href)
									? 'color: var(--fe-primary); font-weight: 700; background-color: var(--fe-bg); border-radius: var(--fe-radius-btn);'
									: 'color: var(--fe-ink);'}
							>
								{item.label}
							</a>
						{/each}
					</nav>

					<div
						class="mt-4 flex flex-col gap-2.5 border-t pt-4"
						style="border-color: var(--fe-border);"
					>
						{#if data.user}
							<div class="flex items-center justify-between text-xs" style="color: var(--fe-ink-muted);">
								<a
									href="/account"
									onclick={() => (mobileMenuOpen = false)}
									class="hover:underline"
								>
									Signed in as <strong style="color: var(--fe-ink);">{data.user.name}</strong> (Account)
								</a>
								{#if data.activeHousehold}
									<span>{data.activeHousehold.name}</span>
								{/if}
							</div>
							<form method="POST" action="/logout">
								<button
									type="submit"
									class="fe-btn-secondary w-full cursor-pointer px-4 py-2 text-sm font-semibold"
								>
									Sign out
								</button>
							</form>
						{:else}
							<a
								href="/login"
								onclick={() => (mobileMenuOpen = false)}
								class="fe-btn-secondary px-4 py-2 text-center text-sm font-semibold"
							>
								Log in
							</a>
							<a
								href="/register"
								onclick={() => (mobileMenuOpen = false)}
								class="fe-btn-primary px-4 py-2 text-center text-sm font-semibold"
							>
								Start household
							</a>
						{/if}
					</div>
				</div>
			{/if}
		</header>

		<main class="flex-1">
			{@render children()}
		</main>

		<!-- SITE FOOTER -->
		<footer
			class="mt-16 border-t py-10 {data.user ? 'pb-24 md:pb-10' : ''}"
			style="background-color: var(--fe-surface); border-color: var(--fe-border);"
		>
			<div
				class="mx-auto flex max-w-6xl flex-col justify-between gap-4 px-5 text-sm sm:flex-row sm:items-center sm:px-8"
			>
				<div class="flex flex-wrap items-baseline gap-2.5">
					<span class="font-bold">Fussy Eater Club</span>
					<span class="text-xs" style="color: var(--fe-ink-muted);">
						Allergy-aware, sensory-friendly meal planning for real family tables.
					</span>
				</div>
				<div class="flex flex-wrap gap-6 text-xs font-medium" style="color: var(--fe-ink-muted);">
					<a href="/recipes" class="hover:underline">Recipes</a>
					<a href="/planner" class="hover:underline">Planner</a>
					<a href="/shopping" class="hover:underline">Shopping</a>
					<a href="/household" class="hover:underline">Household</a>
					{#if data.user}
						<a href="/account" class="hover:underline">Account</a>
					{/if}
					{#if data.user?.role === 'admin'}
						<a href="/admin/ingredients" class="hover:underline">Admin</a>
					{/if}
					<a href="/status" class="hover:underline">Status</a>
					<a href="/design-lab" class="hover:underline">Design Lab</a>
				</div>
			</div>
		</footer>

		{#if data.user}
			<MobileTabBar {currentPath} />
		{/if}
	</div>
{/if}
