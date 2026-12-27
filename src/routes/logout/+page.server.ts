import { redirect } from '@sveltejs/kit';
import {
	KID_COOKIE,
	SESSION_COOKIE,
	deleteSession,
	revokeKidDeviceByToken
} from '#lib/server/auth.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => redirect(303, '/');

export const actions: Actions = {
	default: async ({ cookies, locals }) => {
		const parentToken = cookies.get(SESSION_COOKIE);
		if (parentToken) await deleteSession(locals.db, parentToken);
		cookies.delete(SESSION_COOKIE, { path: '/' });

		const kidToken = cookies.get(KID_COOKIE);
		if (kidToken) await revokeKidDeviceByToken(locals.db, kidToken);
		cookies.delete(KID_COOKIE, { path: '/' });

		redirect(303, '/login');
	}
};
