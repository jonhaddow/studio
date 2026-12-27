import { fail, redirect } from '@sveltejs/kit';
import { asc, eq } from 'drizzle-orm';
import { kid } from '#lib/server/db/schema.ts';
import {
	createProject,
	createProjectFromTemplate,
	deleteProject,
	getKidUsage,
	listAllProjects,
	listArcadeProjects,
	listKidProjects,
	remixProject
} from '#lib/server/projects.ts';
import { STARTER_TEMPLATES, findTemplate } from '#lib/templates.ts';
import type { Actions, PageServerLoad } from './$types';

async function resolveActiveKidId(
	db: App.Locals['db'],
	locals: App.Locals,
	requestedKidId: number | null
) {
	if (locals.kid) return locals.kid.id;
	if (!locals.user) return null;
	if (requestedKidId) {
		const [found] = await db.select({ id: kid.id }).from(kid).where(eq(kid.id, requestedKidId));
		if (found) return found.id;
	}
	const [first] = await db.select({ id: kid.id }).from(kid).orderBy(asc(kid.id)).limit(1);
	return first?.id ?? null;
}

export const load: PageServerLoad = async ({ locals, url }) => {
	const signedIn = Boolean(locals.user || locals.kid);
	const arcade = await listArcadeProjects(locals.db);

	if (!signedIn) {
		return {
			tab: 'arcade' as const,
			projects: [],
			arcade,
			usage: null,
			templates: [],
			activeKidId: null
		};
	}

	const tab = url.searchParams.get('tab') === 'arcade' ? 'arcade' : 'workshop';

	if (locals.kid) {
		const [projects, usage] = await Promise.all([
			listKidProjects(locals.db, locals.kid.id),
			getKidUsage(locals.db, locals.kid.id)
		]);
		return {
			tab,
			projects: projects.map((p) => ({
				...p,
				kidName: locals.kid!.name,
				kidAvatar: locals.kid!.avatar,
				kidColor: locals.kid!.color
			})),
			arcade,
			usage,
			templates: STARTER_TEMPLATES.map(({ id, title, emoji, tagline, accent }) => ({
				id,
				title,
				emoji,
				tagline,
				accent
			})),
			activeKidId: locals.kid.id
		};
	}

	// Parent signed in directly: show all kids' projects + default to first kid profile for building.
	const [allProjects, firstKid] = await Promise.all([
		listAllProjects(locals.db),
		locals.db.select({ id: kid.id }).from(kid).orderBy(asc(kid.id)).limit(1)
	]);
	const activeKidId = firstKid[0]?.id ?? null;
	const usage = activeKidId ? await getKidUsage(locals.db, activeKidId) : null;

	return {
		tab,
		projects: allProjects,
		arcade,
		usage,
		templates: STARTER_TEMPLATES.map(({ id, title, emoji, tagline, accent }) => ({
			id,
			title,
			emoji,
			tagline,
			accent
		})),
		activeKidId
	};
};

export const actions: Actions = {
	newBlank: async ({ request, locals }) => {
		const form = await request.formData();
		const title = String(form.get('title') ?? '').trim() || 'New Creation';
		const requestedKidId = Number(form.get('kidId') ?? 0) || null;
		const kidId = await resolveActiveKidId(locals.db, locals, requestedKidId);
		if (!kidId) {
			return fail(400, { error: 'Create a kid profile in Parent Mode first.' });
		}
		const { projectId } = await createProject(locals.db, {
			kidId,
			title,
			emoji: '✨'
		});
		redirect(303, `/project/${projectId}`);
	},

	fromTemplate: async ({ request, locals }) => {
		const form = await request.formData();
		const templateId = String(form.get('templateId') ?? '');
		const template = findTemplate(templateId);
		if (!template) return fail(400, { error: 'Unknown starter template.' });

		const requestedKidId = Number(form.get('kidId') ?? 0) || null;
		const kidId = await resolveActiveKidId(locals.db, locals, requestedKidId);
		if (!kidId) {
			return fail(400, { error: 'Create a kid profile in Parent Mode first.' });
		}
		const { projectId } = await createProjectFromTemplate(locals.db, kidId, template);
		redirect(303, `/project/${projectId}`);
	},

	remix: async ({ request, locals }) => {
		const form = await request.formData();
		const sourceId = String(form.get('projectId') ?? '');
		const requestedKidId = Number(form.get('kidId') ?? 0) || null;
		const kidId = await resolveActiveKidId(locals.db, locals, requestedKidId);
		if (!kidId) {
			return fail(400, { error: 'Create a kid profile in Parent Mode first.' });
		}
		const created = await remixProject(locals.db, sourceId, kidId);
		if (!created) return fail(404, { error: 'Could not remix that project.' });
		redirect(303, `/project/${created.projectId}`);
	},

	delete: async ({ request, locals }) => {
		if (!locals.user && !locals.kid) return fail(401, { error: 'Please sign in.' });
		const form = await request.formData();
		const projectId = String(form.get('projectId') ?? '');
		if (!projectId) return fail(400, { error: 'Missing creation.' });
		const result = await deleteProject(locals.db, projectId, {
			isParent: Boolean(locals.user),
			kidId: locals.kid?.id
		});
		if (result === 'not_found') return fail(404, { error: 'Creation not found.' });
		if (result === 'forbidden') return fail(403, { error: 'Not allowed.' });
		return { ok: true };
	}
};
