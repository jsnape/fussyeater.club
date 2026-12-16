import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mockEnv = vi.hoisted(() => ({}) as Record<string, string | undefined>);

vi.mock('cloudflare:workers', () => ({
	env: mockEnv
}));

import { sendEmail, getAppUrl } from './email';

describe('email service', () => {
	const originalFetch = globalThis.fetch;

	beforeEach(() => {
		delete mockEnv.RESEND_API_KEY;
		delete mockEnv.EMAIL_FROM;
		delete mockEnv.APP_URL;
	});

	afterEach(() => {
		globalThis.fetch = originalFetch;
		vi.restoreAllMocks();
	});

	it('falls back to dev-console when RESEND_API_KEY is unset', async () => {
		const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});
		const res = await sendEmail({
			to: 'test@example.com',
			subject: 'Welcome',
			html: '<p>Hi</p>',
			text: 'Hi'
		});
		expect(res.provider).toBe('dev-console');
		expect(res.delivered).toBe(true);
		expect(infoSpy).toHaveBeenCalledOnce();
	});

	it('sends via Resend API and handles both ok and error responses', async () => {
		mockEnv.RESEND_API_KEY = 're_test_key';
		mockEnv.EMAIL_FROM = 'Club <club@example.com>';

		globalThis.fetch = vi.fn().mockResolvedValueOnce(new Response('{"id":"123"}', { status: 200 }));
		const ok = await sendEmail({
			to: 'user@example.com',
			subject: 'Reset',
			html: '<p>Link</p>',
			text: 'Link'
		});
		expect(ok).toEqual({ provider: 'resend', delivered: true });

		const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
		globalThis.fetch = vi.fn().mockResolvedValueOnce(new Response('bad key', { status: 401 }));
		const failRes = await sendEmail({
			to: 'user@example.com',
			subject: 'Reset',
			html: '<p>Link</p>',
			text: 'Link'
		});
		expect(failRes).toEqual({ provider: 'resend', delivered: false });
		expect(errSpy).toHaveBeenCalledOnce();
	});

	it('resolves app URL from env, fallback origin, or localhost default', () => {
		expect(getAppUrl()).toBe('http://localhost:5173');
		expect(getAppUrl('https://preview.fussyeater.club/')).toBe('https://preview.fussyeater.club');
		mockEnv.APP_URL = 'https://fussyeater.club/';
		expect(getAppUrl('http://localhost:5173')).toBe('https://fussyeater.club');
	});
});
