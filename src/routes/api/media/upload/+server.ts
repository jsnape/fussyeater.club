import { json, error } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import type { RequestHandler } from './$types';

const ALLOWED_TYPES: Record<string, string> = {
	'image/webp': 'webp',
	'image/jpeg': 'jpg',
	'image/png': 'png',
	'image/avif': 'avif'
};

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export const POST: RequestHandler = async ({ request, locals }) => {
	if (!locals.user || !locals.activeHousehold) {
		throw error(401, 'Please sign in to upload recipe photos.');
	}

	if (!env?.MEDIA_BUCKET) {
		throw error(503, 'R2 media bucket is not configured.');
	}

	const formData = await request.formData();
	const file = formData.get('file');

	if (!(file instanceof File)) {
		throw error(400, 'Please attach an image file.');
	}

	const ext = ALLOWED_TYPES[file.type];
	if (!ext) {
		throw error(400, 'Unsupported image format. Please upload WebP, JPEG, PNG, or AVIF.');
	}

	if (file.size === 0 || file.size > MAX_BYTES) {
		throw error(400, 'Image must be smaller than 5 MB.');
	}

	const key = `recipes/${locals.activeHousehold.id}/${crypto.randomUUID()}.${ext}`;
	const buffer = await file.arrayBuffer();

	await env.MEDIA_BUCKET.put(key, buffer, {
		httpMetadata: {
			contentType: file.type,
			cacheControl: 'public, max-age=31536000, immutable'
		},
		customMetadata: {
			uploadedBy: locals.user.id,
			householdId: locals.activeHousehold.id
		}
	});

	return json({
		key,
		url: `/media/${key}`
	});
};
