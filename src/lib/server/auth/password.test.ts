import { describe, it, expect } from 'vitest';
import { hashPassword, verifyPassword, generateInviteCode, sha256Hex } from './password';

describe('Workers-native auth crypto helpers', () => {
	it('hashes and verifies passwords correctly using PBKDF2', async () => {
		const hash = await hashPassword('super-secret-pasta');
		expect(hash.startsWith('pbkdf2$100000$')).toBe(true);
		expect(await verifyPassword('super-secret-pasta', hash)).toBe(true);
		expect(await verifyPassword('wrong-password', hash)).toBe(false);
	});

	it('generates distinct salted hashes for the same password', async () => {
		const h1 = await hashPassword('same-password');
		const h2 = await hashPassword('same-password');
		expect(h1).not.toBe(h2);
	});

	it('generates clean formatted invite codes without ambiguous characters', () => {
		const code = generateInviteCode();
		expect(code).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}$/);
	});

	it('produces deterministic SHA-256 hex digests', async () => {
		const a = await sha256Hex('token-123');
		const b = await sha256Hex('token-123');
		expect(a).toBe(b);
		expect(a).toHaveLength(64);
	});
});
