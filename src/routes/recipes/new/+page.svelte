<script lang="ts">
	import type { ActionData, PageData } from './$types';
	import RecipeEditorForm from '#lib/components/RecipeEditorForm.svelte';

	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<svelte:head>
	<title>Add Recipe — Fussy Eater Club</title>
</svelte:head>

<div class="mx-auto max-w-4xl px-5 py-10 sm:px-8">
	<div class="mb-7 space-y-1">
		<p class="text-xs font-semibold tracking-[0.14em] uppercase" style="color: var(--fe-secondary);">
			Recipe box
		</p>
		<h1 class="fe-display text-3xl font-bold">Add a recipe</h1>
		<p class="text-sm" style="color: var(--fe-ink-muted);">
			Write a family favourite with fussy-eater tweaks, or bookmark an external recipe link.
		</p>
	</div>

	<RecipeEditorForm
		submitLabel="Save recipe"
		cancelHref="/recipes"
		error={form?.error ?? null}
		canonicalIngredients={data.canonicalIngredients}
		allTags={data.allTags}
	/>
</div>
