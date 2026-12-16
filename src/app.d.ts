import type { Database } from '#lib/server/db';
import type { SessionHousehold } from '#lib/server/auth/session';

declare global {
	namespace Cloudflare {
		interface Env {
			DB: D1Database;
			MEDIA_BUCKET: R2Bucket;
			ASSETS: Fetcher;
			RESEND_API_KEY?: string;
			APP_URL?: string;
			EMAIL_FROM?: string;
		}
	}

	namespace App {
		interface Locals {
			db?: Database;
			user: {
				id: string;
				email: string;
				name: string;
				role: 'user' | 'admin';
			} | null;
			session: {
				idHash: string;
				userId: string;
				expiresAt: number;
			} | null;
			households: SessionHousehold[];
			activeHousehold: SessionHousehold | null;
		}
	}
}

export {};
