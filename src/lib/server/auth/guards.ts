import { redirect } from '@sveltejs/kit';

export function requireAuth(locals: App.Locals, pathname: string) {
	if (!locals.user) {
		throw redirect(303, `/login?next=${encodeURIComponent(pathname)}`);
	}
	return locals.user;
}

export function requireHousehold(locals: App.Locals, pathname: string) {
	const user = requireAuth(locals, pathname);
	if (!locals.activeHousehold) {
		throw redirect(303, '/household');
	}
	return { user, household: locals.activeHousehold };
}
