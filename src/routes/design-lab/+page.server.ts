import type { PageServerLoad } from './$types';
import { loadShowcaseData } from '#lib/server/db/showcase';

export const load: PageServerLoad = async ({ locals }) => {
	const showcase = await loadShowcaseData(locals.db);
	return {
		source: showcase.source,
		recipes: showcase.recipes,
		eaters: showcase.eaters
	};
};
