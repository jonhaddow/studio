import { error } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { project, version } from '#lib/server/db/schema.ts';
import { injectSandboxErrorReporter } from '#lib/server/sandbox.ts';
import type { RequestHandler } from './$types';

const SANDBOX_CSP = [
	'sandbox allow-scripts',
	"default-src 'none'",
	"script-src 'unsafe-inline'",
	"style-src 'unsafe-inline'",
	'img-src data: blob:',
	'media-src data: blob:',
	"connect-src 'none'",
	"form-action 'none'",
	"base-uri 'none'",
	"frame-ancestors 'self'"
].join('; ');

export const GET: RequestHandler = async ({ params, locals }) => {
	const [row] = await locals.db
		.select({
			html: version.html,
			kidId: project.kidId,
			shared: project.shared,
			currentVersionId: project.currentVersionId
		})
		.from(version)
		.innerJoin(project, eq(version.projectId, project.id))
		.where(eq(version.id, params.id));

	if (!row) error(404, 'Not found');

	// Parents and owners can preview any version; other kids and public visitors can only
	// preview the currently published version of a shared Arcade project.
	const signedIn = Boolean(locals.user || locals.kid);
	const isParent = Boolean(locals.user);
	const isOwner = locals.kid?.id === row.kidId;
	if (!isParent && !isOwner && (!row.shared || row.currentVersionId !== params.id)) {
		error(signedIn ? 403 : 404, signedIn ? 'Not allowed' : 'Not found');
	}

	return new Response(injectSandboxErrorReporter(row.html, params.id), {
		headers: {
			'Content-Type': 'text/html; charset=utf-8',
			'Content-Security-Policy': SANDBOX_CSP,
			'X-Frame-Options': 'SAMEORIGIN',
			'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
			'Cache-Control': 'no-store'
		}
	});
};
