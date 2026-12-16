<script lang="ts">
	import type { ActionData, PageData } from './$types';
	import RecipeEditorForm from '#lib/components/RecipeEditorForm.svelte';

	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<svelte:head>
	<title>Edit {data.recipe.title} — Fussy Eater Club</title>
</svelte:head>

<div class="mx-auto max-w-4xl px-5 py-10 sm:px-8">
	<div class="mb-7 space-y-1">
		<p class="text-xs font-semibold tracking-[0.14em] uppercase" style="color: var(--fe-secondary);">
			Editing recipe
		</p>
		<h1 class="fe-display text-3xl font-bold">{data.recipe.title}</h1>
	</div>

	<RecipeEditorForm
		submitLabel="Save changes"
		cancelHref="/recipes/{data.recipe.slug}"
		error={form?.error ?? null}
		canonicalIngredients={data.canonicalIngredients}
		allTags={data.allTags}
		initial={{
			title: data.recipe.title,
			summary: data.recipe.summary,
			visibility: data.recipe.visibility,
			sourceType: data.recipe.sourceType,
			sourceUrl: data.recipe.sourceUrl ?? '',
			sourceReference: data.recipe.sourceReference,
			prepMins: data.recipe.prepMins,
			cookMins: data.recipe.cookMins,
			servings: data.recipe.servings,
			yieldText: data.recipe.yieldText,
			imageKey: data.recipe.imageKey ?? '',
			placeholderTheme: data.recipe.placeholderTheme,
			servingTemp: data.recipe.servingTemp,
			isSeparatedFriendly: data.recipe.isSeparatedFriendly,
			textures: data.recipe.textures,
			allergens: data.recipe.allergens,
			tagSlugs: data.recipe.tags.map((t) => t.slug),
			ingredients: data.recipe.ingredients.map((i) => ({
				rawName: i.rawName,
				quantity: i.quantity === null ? '' : String(i.quantity),
				unit: i.unit,
				prepNote: i.prepNote,
				groupName: i.groupName,
				isOptional: i.isOptional
			})),
			steps: data.recipe.steps.map((s) => ({
				instruction: s.instruction,
				fussyEaterTip: s.fussyEaterTip ?? ''
			}))
		}}
	/>
</div>
