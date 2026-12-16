import { error } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, request }) => {
	if (!env?.MEDIA_BUCKET) {
		throw error(503, 'Media storage unavailable.');
	}

	const key = params.key;
	if (!key || key.includes('..') || !key.startsWith('recipes/')) {
		throw error(404, 'Image not found.');
	}

	const object = await env.MEDIA_BUCKET.get(key);
	if (!object) {
		throw error(404, 'Image not found.');
	}

	const etag = object.httpEtag;
	if (request.headers.get('if-none-match') === etag) {
		return new Response(null, { status: 304 });
	}

	const headers = new Headers();
	object.writeHttpMetadata(headers);
	headers.set('etag', etag);
	headers.set('cache-control', 'public, max-age=31536000, immutable');

	return new Response(object.body as ReadableStream, { headers });
};
