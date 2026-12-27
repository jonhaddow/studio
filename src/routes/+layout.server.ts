import { asc } from 'drizzle-orm';
import { kid } from '#lib/server/db/schema.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	const kids = locals.user
		? await locals.db
				.select({
					id: kid.id,
					name: kid.name,
					avatar: kid.avatar,
					color: kid.color,
					dailyLimit: kid.dailyLimit
				})
				.from(kid)
				.orderBy(asc(kid.id))
		: [];

	return {
		parent: locals.user,
		kid: locals.kid,
		kids
	};
};
