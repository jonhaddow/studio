import { describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { kid, project } from './db/schema.ts';
import { generateAppTurn } from './gemini.ts';
import {
	createProjectFromTemplate,
	getKidUsage,
	listArcadeProjects,
	recordPromptUsage,
	remixProject,
	saveGeneratedVersion
} from './projects.ts';
import { testDb } from './test-db.ts';
import { STARTER_TEMPLATES } from '#lib/templates.ts';

describe('projects, versions & budgets', () => {
	it('creates from template, iterates with fake AI, tracks usage, and remixes', async () => {
		const db = await testDb();
		const [k1, k2] = await db
			.insert(kid)
			.values([
				{
					name: 'Maker A',
					avatar: '🦖',
					color: '#5B4BFF',
					dailyLimit: 2,
					createdAt: '2026-06-01T00:00:00Z'
				},
				{
					name: 'Maker B',
					avatar: '🦄',
					color: '#00B87C',
					dailyLimit: 10,
					createdAt: '2026-06-01T00:00:00Z'
				}
			])
			.returning();

		const { projectId, versionId } = await createProjectFromTemplate(
			db,
			k1.id,
			STARTER_TEMPLATES[0]
		);
		expect(versionId).toBeTruthy();

		// Generate a new version with fake AI.
		const turn = await generateAppTurn({
			prompt: 'Add rainbow lasers',
			currentHtml: STARTER_TEMPLATES[0].html,
			currentTitle: STARTER_TEMPLATES[0].title,
			history: [],
			apiKey: '',
			model: 'gemini-2.5-flash',
			fakeAi: true
		});
		expect(turn.html).toContain('<!doctype html>');

		const v2 = await saveGeneratedVersion(db, {
			projectId,
			parentVersionId: versionId,
			prompt: 'Add rainbow lasers',
			...turn
		});
		expect(v2).not.toBe(versionId);

		// Track daily budget.
		const day = new Date('2026-06-01T12:00:00Z');
		await recordPromptUsage(db, k1.id, day);
		const u1 = await getKidUsage(db, k1.id, day);
		expect(u1).toEqual({ used: 1, limit: 2, remaining: 1 });

		// Share to Arcade and remix into Maker B's workshop.
		await db.update(project).set({ shared: true }).where(eq(project.id, projectId));
		const arcade = await listArcadeProjects(db);
		expect(arcade).toHaveLength(1);

		const remixed = await remixProject(db, projectId, k2.id);
		expect(remixed?.projectId).toBeTruthy();
		expect(remixed?.projectId).not.toBe(projectId);
	});
});
