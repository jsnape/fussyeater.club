<script lang="ts">
	import type { HouseholdCompatibilitySummary } from '#lib/domain/compatibility';
	import { Check, AlertTriangle, ShieldAlert } from '@lucide/svelte';

	interface Props {
		compatibility: HouseholdCompatibilitySummary;
		compact?: boolean;
		showDetails?: boolean;
	}

	let { compatibility, compact = false, showDetails = false }: Props = $props();
</script>

<div class="space-y-2.5">
	<div class="flex flex-wrap items-center gap-1.5">
		{#each compatibility.eaters as eater (eater.eaterId)}
			{@const statusStyle =
				eater.status === 'safe'
					? 'background: var(--fe-safe-bg); color: var(--fe-safe-fg); border-color: var(--fe-safe-border);'
					: eater.status === 'tweak'
						? 'background: var(--fe-tweak-bg); color: var(--fe-tweak-fg); border-color: var(--fe-tweak-border);'
						: 'background: var(--fe-allergy-bg); color: var(--fe-allergy-fg); border-color: var(--fe-allergy-border);'}
			{@const firstName = eater.eaterName.split(' ')[0]}
			<span
				class="fe-pill inline-flex items-center gap-1.5 border font-medium {compact
					? 'px-2 py-0.5 text-xs'
					: 'px-2.5 py-1 text-xs'}"
				style={statusStyle}
				title={eater.reasons.length > 0
					? `${eater.eaterName}: ${eater.reasons.join('; ')}`
					: `${eater.eaterName}: Safe to serve`}
			>
				{#if eater.status === 'safe'}
					<Check class="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} />
				{:else if eater.status === 'tweak'}
					<AlertTriangle class="h-3.5 w-3.5 shrink-0" strokeWidth={2.25} />
				{:else}
					<ShieldAlert class="h-3.5 w-3.5 shrink-0" strokeWidth={2.25} />
				{/if}
				<span>{firstName}</span>
			</span>
		{/each}
	</div>

	{#if showDetails}
		{@const notes = compatibility.eaters.filter((e) => e.reasons.length > 0)}
		{#if notes.length > 0}
			<ul class="space-y-1 text-sm" style="color: var(--fe-ink-muted);">
				{#each notes as eater (eater.eaterId)}
					<li class="flex items-start gap-1.5">
						<span class="font-semibold" style="color: var(--fe-ink);">{eater.eaterName}:</span>
						<span>{eater.reasons.join(' · ')}</span>
					</li>
				{/each}
			</ul>
		{:else if compatibility.totalEaters > 0}
			<p class="text-sm font-medium" style="color: var(--fe-safe-fg);">
				Ready for everyone at the table with no swaps needed.
			</p>
		{/if}
	{/if}
</div>
