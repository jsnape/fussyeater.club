<script lang="ts">
	import type { PageData } from './$types';
	import { Check, AlertTriangle, Database, HardDrive, Mail, Activity } from '@lucide/svelte';

	let { data }: { data: PageData } = $props();

	const overallOk = $derived(data.dbStatus === 'connected');
</script>

<svelte:head>
	<title>System Status — Fussy Eater Club</title>
</svelte:head>

<div class="mx-auto max-w-4xl px-5 py-10 sm:px-8">
	<div class="space-y-2 border-b pb-6" style="border-color: var(--fe-border);">
		<p class="text-xs font-semibold tracking-[0.14em] uppercase" style="color: var(--fe-secondary);">
			System status
		</p>
		<div class="flex flex-wrap items-center justify-between gap-3">
			<h1 class="fe-display text-3xl font-bold">Service health</h1>
			<span
				class="fe-pill inline-flex items-center gap-1.5 border px-3 py-1 text-xs font-semibold"
				style={overallOk
					? 'background-color: var(--fe-safe-bg); color: var(--fe-safe-fg); border-color: var(--fe-safe-border);'
					: 'background-color: var(--fe-allergy-bg); color: var(--fe-allergy-fg); border-color: var(--fe-allergy-border);'}
			>
				{#if overallOk}
					<Check class="h-3.5 w-3.5" />
					All core systems operational
				{:else}
					<AlertTriangle class="h-3.5 w-3.5" />
					Database check failed
				{/if}
			</span>
		</div>
		<p class="fe-mono text-xs" style="color: var(--fe-ink-muted);">
			Last checked: {data.checkedAt} · JSON endpoint:
			<a href="/api/health" class="underline" style="color: var(--fe-primary);">/api/health</a>
		</p>
	</div>

	<div class="mt-8 grid gap-5 sm:grid-cols-2">
		<div class="fe-surface space-y-2 p-5">
			<div class="flex items-center justify-between">
				<span class="inline-flex items-center gap-2 text-sm font-bold">
					<Activity class="h-4 w-4" style="color: var(--fe-primary);" />
					Cloudflare Worker
				</span>
				<span
					class="fe-pill border px-2 py-0.5 text-[11px] font-semibold"
					style="background-color: var(--fe-safe-bg); color: var(--fe-safe-fg); border-color: var(--fe-safe-border);"
				>
					Online
				</span>
			</div>
			<p class="text-xs leading-relaxed" style="color: var(--fe-ink-muted);">
				SvelteKit edge runtime handling server rendering, auth sessions, and API routes.
			</p>
		</div>

		<div class="fe-surface space-y-2 p-5">
			<div class="flex items-center justify-between">
				<span class="inline-flex items-center gap-2 text-sm font-bold">
					<Database class="h-4 w-4" style="color: var(--fe-primary);" />
					Cloudflare D1 Database
				</span>
				<span
					class="fe-pill border px-2 py-0.5 text-[11px] font-semibold capitalize"
					style={data.dbStatus === 'connected'
						? 'background-color: var(--fe-safe-bg); color: var(--fe-safe-fg); border-color: var(--fe-safe-border);'
						: 'background-color: var(--fe-allergy-bg); color: var(--fe-allergy-fg); border-color: var(--fe-allergy-border);'}
				>
					{data.dbStatus}
				</span>
			</div>
			<p class="fe-mono text-xs" style="color: var(--fe-ink-muted);">
				Query latency: {data.dbLatencyMs} ms · {data.publicRecipeCount} public recipes · {data.ingredientCount} canonical ingredients
			</p>
		</div>

		<div class="fe-surface space-y-2 p-5">
			<div class="flex items-center justify-between">
				<span class="inline-flex items-center gap-2 text-sm font-bold">
					<HardDrive class="h-4 w-4" style="color: var(--fe-primary);" />
					Cloudflare R2 Media
				</span>
				<span
					class="fe-pill border px-2 py-0.5 text-[11px] font-semibold"
					style={data.r2Configured
						? 'background-color: var(--fe-safe-bg); color: var(--fe-safe-fg); border-color: var(--fe-safe-border);'
						: 'background-color: var(--fe-tweak-bg); color: var(--fe-tweak-fg); border-color: var(--fe-tweak-border);'}
				>
					{data.r2Configured ? 'Bound' : 'Not bound'}
				</span>
			</div>
			<p class="text-xs leading-relaxed" style="color: var(--fe-ink-muted);">
				Stores compressed WebP recipe photographs served via <code>/media/*</code>.
			</p>
		</div>

		<div class="fe-surface space-y-2 p-5">
			<div class="flex items-center justify-between">
				<span class="inline-flex items-center gap-2 text-sm font-bold">
					<Mail class="h-4 w-4" style="color: var(--fe-primary);" />
					Transactional Email (Resend)
				</span>
				<span
					class="fe-pill border px-2 py-0.5 text-[11px] font-semibold"
					style={data.emailConfigured
						? 'background-color: var(--fe-safe-bg); color: var(--fe-safe-fg); border-color: var(--fe-safe-border);'
						: 'background-color: var(--fe-bg-subtle); color: var(--fe-ink-muted); border-color: var(--fe-border);'}
				>
					{data.emailConfigured ? 'Live API key' : 'Dev console mode'}
				</span>
			</div>
			<p class="text-xs leading-relaxed" style="color: var(--fe-ink-muted);">
				Handles password resets and household invite emails.
			</p>
		</div>
	</div>
</div>
