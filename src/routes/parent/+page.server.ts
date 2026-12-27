import { fail } from '@sveltejs/kit';
import { asc, desc, eq, isNull } from 'drizzle-orm';
import { createPairCode } from '#lib/server/auth.ts';
import { device, kid, pairCode, project } from '#lib/server/db/schema.ts';
import { listAllProjects, todayUtc } from '#lib/server/projects.ts';
import { usage } from '#lib/server/db/schema.ts';
import type { Actions, PageServerLoad } from './$types';

const AVATARS = ['🚀', '🦄', '🦖', '🦊', '🐙', '🤖', '🌈', '🎮'];
const COLORS = ['#5B4BFF', '#00B87C', '#FF5C5C', '#F59E0B', '#EC4899', '#0EA5E9'];

export const load: PageServerLoad = async ({ locals }) => {
	const day = todayUtc();
	const [kids, devices, codes, projects, todayUsage] = await Promise.all([
		locals.db.select().from(kid).orderBy(asc(kid.id)),
		locals.db.select().from(device).where(isNull(device.revokedAt)).orderBy(desc(device.createdAt)),
		locals.db.select().from(pairCode).orderBy(desc(pairCode.expiresAt)),
		listAllProjects(locals.db),
		locals.db.select().from(usage).where(eq(usage.day, day))
	]);

	const nowIso = new Date().toISOString();
	const usageByKid = Object.fromEntries(todayUsage.map((u) => [u.kidId, u.count]));

	return {
		kids,
		devices,
		activeCodes: codes.filter((c) => c.expiresAt > nowIso),
		projects,
		usageByKid,
		avatars: AVATARS,
		colors: COLORS
	};
};

export const actions: Actions = {
	createKid: async ({ request, locals }) => {
		const form = await request.formData();
		const name = String(form.get('name') ?? '').trim();
		const avatar = String(form.get('avatar') ?? '🚀').trim() || '🚀';
		const color = String(form.get('color') ?? '#5B4BFF').trim() || '#5B4BFF';
		const dailyLimit = Math.min(200, Math.max(1, Number(form.get('dailyLimit') ?? 30) || 30));
		if (!name) return fail(400, { error: 'Enter a name for the profile.' });

		await locals.db.insert(kid).values({
			name: name.slice(0, 40),
			avatar: avatar.slice(0, 8),
			color: color.slice(0, 20),
			dailyLimit,
			createdAt: new Date().toISOString()
		});
		return { notice: `Added ${name}!` };
	},

	updateLimit: async ({ request, locals }) => {
		const form = await request.formData();
		const kidId = Number(form.get('kidId'));
		const dailyLimit = Math.min(200, Math.max(1, Number(form.get('dailyLimit') ?? 30) || 30));
		if (!kidId) return fail(400, { error: 'Missing profile.' });
		await locals.db.update(kid).set({ dailyLimit }).where(eq(kid.id, kidId));
		return { notice: 'Daily limit updated.' };
	},

	pairCode: async ({ request, locals }) => {
		const form = await request.formData();
		const kidId = Number(form.get('kidId'));
		const label = String(form.get('label') ?? 'iPad').trim() || 'iPad';
		if (!kidId) return fail(400, { error: 'Missing profile.' });
		const created = await createPairCode(locals.db, kidId, label);
		return {
			newCode: created.code,
			newCodeKidId: kidId,
			notice: `Pairing code ready: ${created.code}`
		};
	},

	revokeDevice: async ({ request, locals }) => {
		const form = await request.formData();
		const deviceId = Number(form.get('deviceId'));
		if (!deviceId) return fail(400, { error: 'Missing device.' });
		await locals.db
			.update(device)
			.set({ revokedAt: new Date().toISOString() })
			.where(eq(device.id, deviceId));
		return { notice: 'Device disconnected.' };
	},

	deleteProject: async ({ request, locals }) => {
		const form = await request.formData();
		const projectId = String(form.get('projectId') ?? '');
		if (!projectId) return fail(400, { error: 'Missing project.' });
		await locals.db.delete(project).where(eq(project.id, projectId));
		return { notice: 'Project deleted.' };
	}
};
