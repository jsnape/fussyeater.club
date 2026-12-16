import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	return {
		user: locals.user,
		households: locals.households,
		activeHousehold: locals.activeHousehold
	};
};
