<script lang="ts">
	import { Home, BookOpen, Calendar, ShoppingBasket } from '@lucide/svelte';

	interface Props {
		currentPath: string;
	}

	let { currentPath }: Props = $props();

	const tabs = [
		{ href: '/', label: 'Home', icon: Home, exact: true },
		{ href: '/recipes', label: 'Recipes', icon: BookOpen, exact: false },
		{ href: '/planner', label: 'Planner', icon: Calendar, exact: false },
		{ href: '/shopping', label: 'Shopping', icon: ShoppingBasket, exact: false }
	];

	function activeFor(href: string, exact: boolean): boolean {
		if (exact) return currentPath === href;
		return currentPath === href || currentPath.startsWith(`${href}/`);
	}
</script>

<nav
	aria-label="Primary mobile navigation"
	class="fixed inset-x-0 bottom-0 z-40 border-t md:hidden"
	style="background-color: var(--fe-surface); border-color: var(--fe-border); padding-bottom: env(safe-area-inset-bottom, 0px);"
>
	<div class="grid grid-cols-4">
		{#each tabs as tab (tab.href)}
			{@const active = activeFor(tab.href, tab.exact)}
			{@const Icon = tab.icon}
			<a
				href={tab.href}
				aria-current={active ? 'page' : undefined}
				class="relative flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-semibold transition-colors"
				style={active ? 'color: var(--fe-primary);' : 'color: var(--fe-ink-muted);'}
			>
				{#if active}
					<span
						class="absolute inset-x-4 top-0 h-0.5"
						style="background-color: var(--fe-primary);"
					></span>
				{/if}
				<Icon class="h-5 w-5" strokeWidth={active ? 2.25 : 1.75} />
				<span>{tab.label}</span>
			</a>
		{/each}
	</div>
</nav>
