import { error, fail, redirect } from '@sveltejs/kit';
import { asc, desc, eq } from 'drizzle-orm';
import { env } from 'cloudflare:workers';
import { kid, message, project, version } from '#lib/server/db/schema.ts';
import { GeminiApiError, generateAppTurn } from '#lib/server/gemini.ts';
import {
	getKidUsage,
	recordPromptUsage,
	remixProject,
	saveGeneratedVersion
} from '#lib/server/projects.ts';
import type { Actions, PageServerLoad } from './$types';

async function loadProjectAndAccess(db: App.Locals['db'], locals: App.Locals, id: string) {
	const [row] = await db
		.select({
			id: project.id,
			kidId: project.kidId,
			title: project.title,
			emoji: project.emoji,
			shared: project.shared,
			currentVersionId: project.currentVersionId,
			updatedAt: project.updatedAt,
			kidName: kid.name,
			kidAvatar: kid.avatar
		})
		.from(project)
		.innerJoin(kid, eq(project.kidId, kid.id))
		.where(eq(project.id, id));

	if (!row) error(404, 'Creation not found');

	const signedIn = Boolean(locals.user || locals.kid);
	const isParent = Boolean(locals.user);
	const isOwner = locals.kid?.id === row.kidId;
	const canEdit = isParent || isOwner;
	if (!canEdit && !row.shared) {
		error(signedIn ? 403 : 404, signedIn ? 'Not allowed' : 'Creation not found');
	}

	return { row, canEdit };
}

export const load: PageServerLoad = async ({ params, locals, url }) => {
	const { row, canEdit } = await loadProjectAndAccess(locals.db, locals, params.id);

	const [versions, messages, usage] = await Promise.all([
		canEdit
			? locals.db
					.select({
						id: version.id,
						parentVersionId: version.parentVersionId,
						summary: version.summary,
						createdAt: version.createdAt
					})
					.from(version)
					.where(eq(version.projectId, row.id))
					.orderBy(desc(version.createdAt))
			: Promise.resolve([]),
		canEdit
			? locals.db
					.select({
						id: message.id,
						role: message.role,
						content: message.content,
						versionId: message.versionId,
						createdAt: message.createdAt
					})
					.from(message)
					.where(eq(message.projectId, row.id))
					.orderBy(asc(message.id))
			: Promise.resolve([]),
		canEdit ? getKidUsage(locals.db, row.kidId) : Promise.resolve(null)
	]);

	return {
		project: row,
		canEdit,
		versions,
		messages,
		usage,
		startPlay: url.searchParams.get('play') === '1'
	};
};

export const actions: Actions = {
	prompt: async ({ request, params, locals }) => {
		const { row, canEdit } = await loadProjectAndAccess(locals.db, locals, params.id);
		if (!canEdit) return fail(403, { error: 'You can only edit your own creations.' });

		const form = await request.formData();
		const prompt = String(form.get('prompt') ?? '').trim();
		if (!prompt) return fail(400, { error: 'Type or speak an idea first!' });
		if (prompt.length > 1000) return fail(400, { error: 'Keep your idea under 1,000 characters.' });

		const usage = await getKidUsage(locals.db, row.kidId);
		if (usage.remaining <= 0) {
			return fail(429, {
				error: `You’ve used all ${usage.limit} ideas for today! Ask a grown-up or come back tomorrow.`
			});
		}

		const [currentVersion, historyRows] = await Promise.all([
			row.currentVersionId
				? locals.db
						.select({ html: version.html })
						.from(version)
						.where(eq(version.id, row.currentVersionId))
						.then((r) => r[0] ?? null)
				: Promise.resolve(null),
			locals.db
				.select({ role: message.role, content: message.content })
				.from(message)
				.where(eq(message.projectId, row.id))
				.orderBy(asc(message.id))
		]);

		const fakeAi = typeof process !== 'undefined' && process.env?.FAKE_AI === '1';

		try {
			const generated = await generateAppTurn({
				prompt,
				currentHtml: currentVersion?.html ?? null,
				currentTitle: row.title,
				history: historyRows.map((m) => ({
					role: m.role === 'assistant' ? 'assistant' : 'user',
					content: m.content
				})),
				apiKey: env.GEMINI_API_KEY ?? '',
				model: env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
				fakeAi
			});

			await saveGeneratedVersion(locals.db, {
				projectId: row.id,
				parentVersionId: row.currentVersionId,
				prompt,
				reply: generated.reply,
				title: generated.title,
				emoji: generated.emoji,
				summary: generated.summary,
				html: generated.html
			});
			await recordPromptUsage(locals.db, row.kidId);
			return { ok: true };
		} catch (err) {
			const detail = err instanceof Error ? err.message : String(err);
			console.error(`Gemini generation failed: ${detail}`);
			if (err instanceof GeminiApiError && (err.status === 429 || err.status === 503)) {
				return fail(503, {
					error: 'Studio is a bit busy right now — wait a few seconds and try again!'
				});
			}
			return fail(500, {
				error: 'Studio had a hiccup building that. Try again or rephrase your idea!'
			});
		}
	},

	restore: async ({ request, params, locals }) => {
		const { row, canEdit } = await loadProjectAndAccess(locals.db, locals, params.id);
		if (!canEdit) return fail(403, { error: 'Not allowed.' });

		const form = await request.formData();
		const versionId = String(form.get('versionId') ?? '');
		const [target] = await locals.db
			.select({ id: version.id, projectId: version.projectId })
			.from(version)
			.where(eq(version.id, versionId));
		if (!target || target.projectId !== row.id) return fail(404, { error: 'Version not found.' });

		await locals.db
			.update(project)
			.set({ currentVersionId: target.id, updatedAt: new Date().toISOString() })
			.where(eq(project.id, row.id));
		return { ok: true };
	},

	toggleShare: async ({ params, locals }) => {
		const { row, canEdit } = await loadProjectAndAccess(locals.db, locals, params.id);
		if (!canEdit) return fail(403, { error: 'Not allowed.' });

		await locals.db
			.update(project)
			.set({ shared: !row.shared, updatedAt: new Date().toISOString() })
			.where(eq(project.id, row.id));
		return { ok: true };
	},

	remix: async ({ params, locals }) => {
		if (!locals.user && !locals.kid) return fail(401, { error: 'Please sign in.' });
		const { row } = await loadProjectAndAccess(locals.db, locals, params.id);
		const targetKidId = locals.kid?.id ?? row.kidId;
		const created = await remixProject(locals.db, row.id, targetKidId);
		if (!created) return fail(400, { error: 'Nothing to remix yet.' });
		redirect(303, `/project/${created.projectId}`);
	},

	delete: async ({ params, locals }) => {
		const { row, canEdit } = await loadProjectAndAccess(locals.db, locals, params.id);
		if (!canEdit) return fail(403, { error: 'Not allowed.' });
		await locals.db.delete(project).where(eq(project.id, row.id));
		redirect(303, '/');
	}
};
