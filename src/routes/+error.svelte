<script lang="ts">
	import { page } from '$app/state';
</script>

<div class="mx-auto max-w-lg px-5 py-20 text-center sm:px-8">
	<p class="fe-mono text-xs font-semibold tracking-widest uppercase" style="color: var(--fe-accent);">
		Error {page.status}
	</p>
	<h1 class="fe-display mt-2 text-3xl font-bold">
		{#if page.status === 404}
			Page not found
		{:else if page.status === 403}
			You don’t have access to this page
		{:else}
			Something went wrong
		{/if}
	</h1>
	<p class="mt-2 text-sm" style="color: var(--fe-ink-muted);">
		{page.error?.message || 'We couldn’t load that page.'}
	</p>
	<div class="mt-6 flex justify-center gap-3">
		<a href="/" class="fe-btn-primary px-4 py-2 text-sm font-semibold">Go home</a>
		<a href="/household" class="fe-btn-secondary px-4 py-2 text-sm font-semibold">Household</a>
	</div>
</div>
