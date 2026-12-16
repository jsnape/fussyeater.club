import { defineConfig, bindings } from '@cloudflare/config';

export default defineConfig({
	worker: {
		name: 'fussyeater-club',
		compatibilityDate: '2026-03-29',
		compatibilityFlags: ['nodejs_compat'],
		domains: ['fussyeater.club'],
		workersDev: true,
		previewUrls: true,
		observability: {
			enabled: false,
			headSamplingRate: 1,
			logs: {
				enabled: true,
				headSamplingRate: 1,
				persist: true,
				invocationLogs: true
			},
			traces: {
				enabled: true,
				persist: true,
				headSamplingRate: 1
			}
		},
		env: {
			DB: bindings.d1({
				name: 'd1-fussyeater-prod',
				id: '61d7bbe1-0107-4ce2-8a33-33d0787f49c9'
			}),
			MEDIA_BUCKET: bindings.r2({
				name: 'fussy-eater-media'
			}),
			APP_URL: bindings.text('https://fussyeater.club'),
			EMAIL_FROM: bindings.text('Fussy Eater Club <hello@fussyeater.club>')
		}
	}
});
