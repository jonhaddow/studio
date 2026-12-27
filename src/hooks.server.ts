import { error, redirect } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { dev } from '$app/env';
import { env } from 'cloudflare:workers';
import { drizzle } from 'drizzle-orm/d1';
import * as schema from '#lib/server/db/schema.ts';
import {
	KID_COOKIE,
	SESSION_COOKIE,
	setKidCookie,
	setSessionCookie,
	validateKidDevice,
	validateSession
} from '#lib/server/auth.ts';

if (dev) await import('./node-shims.ts');

/** Pages anyone can reach without signing in. */
const PUBLIC = [/^\/login$/, /^\/auth\//];

/** Sent with every non-sandbox page and endpoint. */
const SECURITY_HEADERS = {
	'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
	'X-Frame-Options': 'DENY',
	'X-Content-Type-Options': 'nosniff',
	'Referrer-Policy': 'same-origin',
	// Allow microphone for iPad voice-to-prompt input.
	'Permissions-Policy': 'camera=(), microphone=(self), geolocation=()'
};

export const handle: Handle = async ({ event, resolve }) => {
	const db = drizzle(env.DB, { schema });
	event.locals.db = db;
	event.locals.user = null;
	event.locals.kid = null;

	const parentToken = event.cookies.get(SESSION_COOKIE);
	if (parentToken) {
		const result = await validateSession(db, parentToken);
		if (result) {
			event.locals.user = result.user;
			if (result.renewed) setSessionCookie(event.cookies, parentToken, result.expiresAt);
		} else {
			event.cookies.delete(SESSION_COOKIE, { path: '/' });
		}
	}

	const kidToken = event.cookies.get(KID_COOKIE);
	if (kidToken) {
		const result = await validateKidDevice(db, kidToken);
		if (result) {
			event.locals.kid = result.kid;
			if (result.renewed) setKidCookie(event.cookies, kidToken, result.expiresAt);
		} else {
			event.cookies.delete(KID_COOKIE, { path: '/' });
		}
	}

	const path = event.url.pathname;
	const signedIn = Boolean(event.locals.user || event.locals.kid);
	if (!signedIn && !PUBLIC.some((p) => p.test(path))) {
		if (event.request.method !== 'GET') error(401, 'Please sign in');
		redirect(303, `/login?next=${encodeURIComponent(path + event.url.search)}`);
	}

	// Parent Mode is strictly for Google-authenticated parents.
	if (path.startsWith('/parent') && !event.locals.user) {
		if (event.request.method !== 'GET') error(403, 'Parent sign-in required');
		redirect(303, '/');
	}

	const response = await resolve(event);
	const isSandbox = path.startsWith('/sandbox/');
	for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
		// Sandbox routes set their own strict framing & sandbox CSP headers.
		if (isSandbox && (name === 'X-Frame-Options' || name === 'Permissions-Policy')) continue;
		response.headers.set(name, value);
	}
	const type = response.headers.get('content-type') ?? '';
	if (type.startsWith('text/html') || type.startsWith('application/json'))
		response.headers.set('Cache-Control', 'no-store');
	return response;
};
