<script lang="ts">
	import type { ThemeId } from '#lib/themes';

	interface Props {
		theme: 'pasta' | 'bowl' | 'bake' | 'crunch' | 'soup' | 'sweet';
		variant?: ThemeId;
		class?: string;
	}

	let { theme, variant = 'soft-summer', class: className = '' }: Props = $props();

	const palettes = {
		'soft-summer': {
			pasta: { bg: '#E9EEF3', accent: '#9C5B70', accent2: '#466F6B', ink: '#262F3B', plate: '#FAFBFD', highlight: '#DFD49F' },
			bowl: { bg: '#E5EFEF', accent: '#456482', accent2: '#466F6B', ink: '#262F3B', plate: '#FAFBFD', highlight: '#C9B8CC' },
			bake: { bg: '#EFF1EA', accent: '#466F6B', accent2: '#456482', ink: '#262F3B', plate: '#FAFBFD', highlight: '#E5DDA9' },
			crunch: { bg: '#EEEBF2', accent: '#6C648B', accent2: '#9C5B70', ink: '#262F3B', plate: '#FAFBFD', highlight: '#DFD49F' },
			soup: { bg: '#F2EAEF', accent: '#9C5B70', accent2: '#456482', ink: '#262F3B', plate: '#FAFBFD', highlight: '#C2D5E3' },
			sweet: { bg: '#E7EEF4', accent: '#7D6387', accent2: '#9C5B70', ink: '#262F3B', plate: '#FAFBFD', highlight: '#E3D9A8' }
		},
		'soft-autumn': {
			pasta: { bg: '#EFE8DF', accent: '#9E5B46', accent2: '#5A6B4C', ink: '#312A24', plate: '#FCFBF8', highlight: '#D8BC88' },
			bowl: { bg: '#E9EFE5', accent: '#5A6B4C', accent2: '#8F6B3E', ink: '#312A24', plate: '#FCFBF8', highlight: '#D5A998' },
			bake: { bg: '#F1EBDD', accent: '#8F6B3E', accent2: '#5A6B4C', ink: '#312A24', plate: '#FCFBF8', highlight: '#DFC793' },
			crunch: { bg: '#F2E7DF', accent: '#9E5B46', accent2: '#8F6B3E', ink: '#312A24', plate: '#FCFBF8', highlight: '#C6CFAF' },
			soup: { bg: '#F1E5DC', accent: '#A86244', accent2: '#5A6B4C', ink: '#312A24', plate: '#FCFBF8', highlight: '#DEC592' },
			sweet: { bg: '#EEE9E2', accent: '#8D6E63', accent2: '#9E5B46', ink: '#312A24', plate: '#FCFBF8', highlight: '#E0CB9D' }
		},
		'clear-spring': {
			pasta: { bg: '#F7EFEA', accent: '#C4493B', accent2: '#1E7363', ink: '#1E2E26', plate: '#FFFFFF', highlight: '#F2D679' },
			bowl: { bg: '#E6F4EE', accent: '#1E7363', accent2: '#257482', ink: '#1E2E26', plate: '#FFFFFF', highlight: '#F3B4A4' },
			bake: { bg: '#F3F5E7', accent: '#257482', accent2: '#1E7363', ink: '#1E2E26', plate: '#FFFFFF', highlight: '#F4DC84' },
			crunch: { bg: '#F6EFE6', accent: '#C4493B', accent2: '#257482', ink: '#1E2E26', plate: '#FFFFFF', highlight: '#A8DFC8' },
			soup: { bg: '#F9EEE8', accent: '#D05A40', accent2: '#1E7363', ink: '#1E2E26', plate: '#FFFFFF', highlight: '#F5DF8E' },
			sweet: { bg: '#EBF4F4', accent: '#257482', accent2: '#C4493B', ink: '#1E2E26', plate: '#FFFFFF', highlight: '#F5DF8E' }
		},
		'cool-winter': {
			pasta: { bg: '#E9EEF6', accent: '#9D174D', accent2: '#176B5B', ink: '#111827', plate: '#FFFFFF', highlight: '#B9CDE6' },
			bowl: { bg: '#E2F2EE', accent: '#1D4E89', accent2: '#176B5B', ink: '#111827', plate: '#FFFFFF', highlight: '#E6B2C8' },
			bake: { bg: '#EBF0F7', accent: '#176B5B', accent2: '#1D4E89', ink: '#111827', plate: '#FFFFFF', highlight: '#ECE29F' },
			crunch: { bg: '#EDEAF6', accent: '#4C3B8B', accent2: '#9D174D', ink: '#111827', plate: '#FFFFFF', highlight: '#B6CCE8' },
			soup: { bg: '#F5E7EE', accent: '#9D174D', accent2: '#1D4E89', ink: '#111827', plate: '#FFFFFF', highlight: '#B3DCD2' },
			sweet: { bg: '#E9EFF7', accent: '#7E2261', accent2: '#1D4E89', ink: '#111827', plate: '#FFFFFF', highlight: '#EEE4A8' }
		}
	};

	const p = $derived(palettes[variant][theme]);
</script>

<svg
	viewBox="0 0 400 220"
	preserveAspectRatio="xMidYMid slice"
	fill="none"
	xmlns="http://www.w3.org/2000/svg"
	class={className}
	role="img"
	aria-label="Minimal illustrated dish artwork"
>
	<rect width="400" height="220" fill={p.bg} />
	<!-- Quiet architectural linen grid lines -->
	<line x1="0" y1="55" x2="400" y2="55" stroke={p.ink} stroke-opacity="0.06" stroke-width="1" />
	<line x1="0" y1="165" x2="400" y2="165" stroke={p.ink} stroke-opacity="0.06" stroke-width="1" />
	<line x1="100" y1="0" x2="100" y2="220" stroke={p.ink} stroke-opacity="0.06" stroke-width="1" />
	<line x1="300" y1="0" x2="300" y2="220" stroke={p.ink} stroke-opacity="0.06" stroke-width="1" />

	<!-- Ceramic plate -->
	<circle cx="200" cy="110" r="72" fill={p.plate} stroke={p.ink} stroke-opacity="0.14" stroke-width="1.5" />
	<circle cx="200" cy="110" r="56" stroke={p.ink} stroke-opacity="0.1" stroke-width="1" />

	{#if theme === 'pasta'}
		<path d="M162 120C178 92 222 92 238 120" stroke={p.accent} stroke-width="14" stroke-linecap="round" opacity="0.88" />
		<path d="M170 108C186 88 214 88 230 108" stroke={p.highlight} stroke-width="6" stroke-linecap="round" />
		<path d="M176 128C192 114 208 114 224 128" stroke={p.highlight} stroke-width="5" stroke-linecap="round" />
		<circle cx="192" cy="100" r="5.5" fill={p.accent2} />
		<circle cx="211" cy="104" r="5" fill={p.accent2} />
	{:else if theme === 'crunch'}
		<rect x="160" y="84" width="50" height="17" rx="8.5" transform="rotate(-12 160 84)" fill={p.accent} opacity="0.86" />
		<rect x="184" y="102" width="54" height="17" rx="8.5" transform="rotate(7 184 102)" fill={p.accent} opacity="0.72" />
		<rect x="166" y="122" width="50" height="16" rx="8" transform="rotate(-5 166 122)" fill={p.highlight} />
		<circle cx="238" cy="84" r="12" fill={p.accent2} opacity="0.85" />
		<circle cx="238" cy="84" r="6" fill={p.plate} />
	{:else if theme === 'bowl'}
		<circle cx="178" cy="94" r="20" fill={p.accent2} opacity="0.82" />
		<circle cx="222" cy="96" r="18" fill={p.accent} opacity="0.8" />
		<circle cx="188" cy="132" r="16" fill={p.highlight} />
		<circle cx="224" cy="130" r="14" fill={p.bg} stroke={p.ink} stroke-opacity="0.35" stroke-width="1.5" />
	{:else if theme === 'bake'}
		<rect x="154" y="80" width="92" height="60" rx="10" fill={p.accent} opacity="0.82" />
		<rect x="164" y="90" width="72" height="40" rx="6" fill={p.highlight} />
		<circle cx="184" cy="110" r="7" fill={p.accent2} />
		<circle cx="204" cy="104" r="6" fill={p.accent2} />
		<circle cx="218" cy="116" r="7" fill={p.accent2} />
	{:else if theme === 'soup'}
		<circle cx="200" cy="110" r="42" fill={p.accent} opacity="0.84" />
		<path d="M182 108C192 98 210 98 218 110C207 120 191 120 182 108Z" fill={p.plate} opacity="0.85" />
		<path d="M188 58C188 50 194 50 194 42" stroke={p.ink} stroke-width="2" stroke-linecap="round" opacity="0.28" />
		<path d="M208 56C208 48 214 48 214 40" stroke={p.ink} stroke-width="2" stroke-linecap="round" opacity="0.28" />
	{:else}
		<circle cx="188" cy="118" r="24" fill={p.highlight} />
		<circle cx="212" cy="102" r="22" fill={p.accent} opacity="0.78" />
		<circle cx="200" cy="96" r="6" fill={p.accent2} />
		<circle cx="218" cy="110" r="4.5" fill={p.plate} />
	{/if}
</svg>
