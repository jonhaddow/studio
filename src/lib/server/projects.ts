import { and, desc, eq, sql } from 'drizzle-orm';
import { randomToken } from './auth.ts';
import type { DB } from './db/index.ts';
import { kid, message, project, usage, version } from './db/schema.ts';
import type { StarterTemplate } from '#lib/templates.ts';

export function todayUtc(now = new Date()) {
	return now.toISOString().slice(0, 10);
}

/** Returns how many AI prompts a kid has used today and their daily cap. */
export async function getKidUsage(db: DB, kidId: number, now = new Date()) {
	const day = todayUtc(now);
	const [[k], [u]] = await Promise.all([
		db.select({ dailyLimit: kid.dailyLimit }).from(kid).where(eq(kid.id, kidId)),
		db
			.select({ count: usage.count })
			.from(usage)
			.where(and(eq(usage.kidId, kidId), eq(usage.day, day)))
	]);
	const used = u?.count ?? 0;
	const limit = k?.dailyLimit ?? 30;
	return { used, limit, remaining: Math.max(0, limit - used) };
}

/** Increments a kid's daily prompt usage count by 1. */
export async function recordPromptUsage(db: DB, kidId: number, now = new Date()) {
	const day = todayUtc(now);
	await db
		.insert(usage)
		.values({ kidId, day, count: 1 })
		.onConflictDoUpdate({
			target: [usage.kidId, usage.day],
			set: { count: sql`${usage.count} + 1` }
		});
}

/** Creates a brand new project (optionally seeded from a starter template or existing HTML). */
export async function createProject(
	db: DB,
	opts: {
		kidId: number;
		title: string;
		emoji: string;
		html?: string;
		summary?: string;
		introMessage?: string;
	},
	now = new Date()
) {
	const projectId = randomToken(9);
	const ts = now.toISOString();
	let versionId: string | null = null;

	if (opts.html) {
		versionId = randomToken(9);
		await db.batch([
			db.insert(project).values({
				id: projectId,
				kidId: opts.kidId,
				title: opts.title.slice(0, 60),
				emoji: opts.emoji.slice(0, 8),
				shared: false,
				currentVersionId: versionId,
				createdAt: ts,
				updatedAt: ts
			}),
			db.insert(version).values({
				id: versionId,
				projectId,
				parentVersionId: null,
				html: opts.html,
				summary: opts.summary ?? 'Starter template',
				createdAt: ts
			}),
			db.insert(message).values({
				projectId,
				role: 'assistant',
				content:
					opts.introMessage ?? `Here’s ${opts.title}! Tell me what you’d like to change or add.`,
				versionId,
				createdAt: ts
			})
		]);
	} else {
		await db.insert(project).values({
			id: projectId,
			kidId: opts.kidId,
			title: opts.title.slice(0, 60),
			emoji: opts.emoji.slice(0, 8),
			shared: false,
			currentVersionId: null,
			createdAt: ts,
			updatedAt: ts
		});
	}

	return { projectId, versionId };
}

export async function createProjectFromTemplate(
	db: DB,
	kidId: number,
	template: StarterTemplate,
	now = new Date()
) {
	return createProject(
		db,
		{
			kidId,
			title: template.title,
			emoji: template.emoji,
			html: template.html,
			summary: `Started from ${template.title}`,
			introMessage: `I loaded ${template.title} for you! Play it on the left, or tell me how you want to remix it.`
		},
		now
	);
}

/** Copies a shared Arcade project into a kid's own Workshop. */
export async function remixProject(db: DB, sourceProjectId: string, targetKidId: number) {
	const [src] = await db.select().from(project).where(eq(project.id, sourceProjectId));
	if (!src || !src.currentVersionId) return null;
	const [ver] = await db.select().from(version).where(eq(version.id, src.currentVersionId));
	if (!ver) return null;

	return createProject(db, {
		kidId: targetKidId,
		title: `${src.title} Remix`.slice(0, 60),
		emoji: src.emoji,
		html: ver.html,
		summary: `Remixed from ${src.title}`,
		introMessage: `You remixed "${src.title}"! Now it’s yours — what should we change first?`
	});
}

/** Lists a kid's projects, newest updated first. */
export function listKidProjects(db: DB, kidId: number) {
	return db
		.select({
			id: project.id,
			kidId: project.kidId,
			title: project.title,
			emoji: project.emoji,
			shared: project.shared,
			currentVersionId: project.currentVersionId,
			updatedAt: project.updatedAt
		})
		.from(project)
		.where(eq(project.kidId, kidId))
		.orderBy(desc(project.updatedAt));
}

/** Lists all projects shared to the Family Arcade with their creator's name & avatar. */
export function listArcadeProjects(db: DB) {
	return db
		.select({
			id: project.id,
			kidId: project.kidId,
			title: project.title,
			emoji: project.emoji,
			currentVersionId: project.currentVersionId,
			updatedAt: project.updatedAt,
			kidName: kid.name,
			kidAvatar: kid.avatar,
			kidColor: kid.color
		})
		.from(project)
		.innerJoin(kid, eq(project.kidId, kid.id))
		.where(eq(project.shared, true))
		.orderBy(desc(project.updatedAt));
}

/** Lists every project in the household (for Parent Mode). */
export function listAllProjects(db: DB) {
	return db
		.select({
			id: project.id,
			kidId: project.kidId,
			title: project.title,
			emoji: project.emoji,
			shared: project.shared,
			currentVersionId: project.currentVersionId,
			updatedAt: project.updatedAt,
			kidName: kid.name,
			kidAvatar: kid.avatar,
			kidColor: kid.color
		})
		.from(project)
		.innerJoin(kid, eq(project.kidId, kid.id))
		.orderBy(desc(project.updatedAt));
}

/** Saves an AI-generated version and both user + assistant messages. */
export async function saveGeneratedVersion(
	db: DB,
	opts: {
		projectId: string;
		parentVersionId: string | null;
		prompt: string;
		reply: string;
		title: string;
		emoji: string;
		summary: string;
		html: string;
	},
	now = new Date()
) {
	const versionId = randomToken(9);
	const ts = now.toISOString();
	await db.batch([
		db.insert(version).values({
			id: versionId,
			projectId: opts.projectId,
			parentVersionId: opts.parentVersionId,
			html: opts.html,
			summary: opts.summary,
			createdAt: ts
		}),
		db.insert(message).values({
			projectId: opts.projectId,
			role: 'user',
			content: opts.prompt,
			versionId: null,
			createdAt: ts
		}),
		db.insert(message).values({
			projectId: opts.projectId,
			role: 'assistant',
			content: opts.reply,
			versionId,
			createdAt: ts
		}),
		db
			.update(project)
			.set({
				title: opts.title,
				emoji: opts.emoji,
				currentVersionId: versionId,
				updatedAt: ts
			})
			.where(eq(project.id, opts.projectId))
	]);
	return versionId;
}

/** Deletes a project if the actor is a parent or the owning kid. */
export async function deleteProject(
	db: DB,
	projectId: string,
	actor: { isParent: boolean; kidId?: number | null }
): Promise<'deleted' | 'not_found' | 'forbidden'> {
	const [row] = await db
		.select({ id: project.id, kidId: project.kidId })
		.from(project)
		.where(eq(project.id, projectId));
	if (!row) return 'not_found';
	if (!actor.isParent && actor.kidId !== row.kidId) return 'forbidden';

	await db.delete(project).where(eq(project.id, row.id));
	return 'deleted';
}
