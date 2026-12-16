import { describe, it, expect } from 'vitest';
import { requireAuth, requireHousehold } from './guards';

describe('auth guards', () => {
	it('returns user when authenticated and redirects to login when anonymous', () => {
		const locals: App.Locals = {
			user: { id: 'u1', email: 'a@b.com', name: 'Sam', role: 'user' as const },
			session: null,
			households: [],
			activeHousehold: null,
			db: undefined
		};

		expect(requireAuth(locals, '/planner')).toEqual(locals.user);

		const anon = { ...locals, user: null } as App.Locals;
		try {
			requireAuth(anon, '/planner?week=1');
			expect.fail('should have thrown redirect');
		} catch (err) {
			expect(err).toMatchObject({
				status: 303,
				location: '/login?next=%2Fplanner%3Fweek%3D1'
			});
		}
	});

	it('returns user and active household or redirects to /household when missing', () => {
		const household = { id: 'hh1', name: 'Home', slug: 'home', role: 'owner' as const };
		const locals: App.Locals = {
			user: { id: 'u1', email: 'a@b.com', name: 'Sam', role: 'user' as const },
			session: null,
			households: [household],
			activeHousehold: household,
			db: undefined
		};

		expect(requireHousehold(locals, '/shopping')).toEqual({
			user: locals.user,
			household
		});

		const noHh = { ...locals, activeHousehold: null } as App.Locals;
		try {
			requireHousehold(noHh, '/shopping');
			expect.fail('should have thrown redirect');
		} catch (err) {
			expect(err).toMatchObject({
				status: 303,
				location: '/household'
			});
		}
	});
});
