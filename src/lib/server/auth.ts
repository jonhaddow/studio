import type { Cookies } from '@sveltejs/kit';
import { and, eq, gt, isNull, lt } from 'drizzle-orm';
import { device, kid, pairCode, session, user, type Kid, type User } from './db/schema.ts';
import type { DB } from './db/index.ts';

export const SESSION_COOKIE = 'session';
export const KID_COOKIE = 'kid_device';
const DAY = 86_400_000;
const SESSION_DAYS = 60;
const RENEW_WITHIN_DAYS = 30;
const KID_DEVICE_DAYS = 180;
const KID_RENEW_WITHIN_DAYS = 60;
const PAIR_CODE_MINUTES = 10;

export type SessionUser = Pick<User, 'id' | 'email' | 'name'>;
export type SessionKid = Pick<Kid, 'id' | 'name' | 'avatar' | 'color' | 'dailyLimit'> & {
	deviceId: number;
};

async function sha256(text: string) {
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
	return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function randomToken(bytesLength = 32) {
	const bytes = crypto.getRandomValues(new Uint8Array(bytesLength));
	return btoa(String.fromCharCode(...bytes))
		.replaceAll('+', '-')
		.replaceAll('/', '_')
		.replace(/=+$/, '');
}

/** 6-digit numeric pairing code, cryptographically random. */
function randomPairCode() {
	const buf = new Uint32Array(1);
	crypto.getRandomValues(buf);
	return String(buf[0] % 1_000_000).padStart(6, '0');
}

/** The allowlisted parent for a Google account, if any. Emails compare case-insensitively. */
export async function findAllowedUser(db: DB, email: string) {
	const [u] = await db.select().from(user).where(eq(user.email, email.trim().toLowerCase()));
	return u ?? null;
}

/** Everyone on the parent allowlist, by name. */
export function allowedUsers(db: DB) {
	return db.select({ email: user.email, name: user.name }).from(user).orderBy(user.name);
}

/** Starts a parent session; returns the token for the cookie and when it expires. */
export async function createSession(db: DB, userId: number, now = new Date()) {
	const token = randomToken();
	const expiresAt = new Date(now.getTime() + SESSION_DAYS * DAY);
	await db.batch([
		db.delete(session).where(lt(session.expiresAt, now.toISOString())),
		db
			.insert(session)
			.values({ id: await sha256(token), userId, expiresAt: expiresAt.toISOString() })
	]);
	return { token, expiresAt };
}

/** Validates a parent session cookie and renews it if approaching expiry. */
export async function validateSession(
	db: DB,
	token: string,
	now = new Date()
): Promise<{ user: SessionUser; expiresAt: Date; renewed: boolean } | null> {
	const id = await sha256(token);
	const [row] = await db
		.select({
			expiresAt: session.expiresAt,
			user: { id: user.id, email: user.email, name: user.name }
		})
		.from(session)
		.innerJoin(user, eq(session.userId, user.id))
		.where(and(eq(session.id, id), gt(session.expiresAt, now.toISOString())));
	if (!row) return null;

	let expiresAt = new Date(row.expiresAt);
	const renewed = expiresAt.getTime() - now.getTime() < RENEW_WITHIN_DAYS * DAY;
	if (renewed) {
		expiresAt = new Date(now.getTime() + SESSION_DAYS * DAY);
		await db.update(session).set({ expiresAt: expiresAt.toISOString() }).where(eq(session.id, id));
	}
	return { user: row.user, expiresAt, renewed };
}

export async function deleteSession(db: DB, token: string) {
	await db.delete(session).where(eq(session.id, await sha256(token)));
}

export function setSessionCookie(cookies: Cookies, token: string, expiresAt: Date) {
	cookies.set(SESSION_COOKIE, token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		expires: expiresAt
	});
}

/** Creates a 6-digit one-time pairing code for a kid's device (valid 10 minutes). */
export async function createPairCode(db: DB, kidId: number, label: string, now = new Date()) {
	const expiresAt = new Date(now.getTime() + PAIR_CODE_MINUTES * 60_000).toISOString();
	await db.delete(pairCode).where(lt(pairCode.expiresAt, now.toISOString()));
	for (let attempt = 0; attempt < 5; attempt++) {
		const code = randomPairCode();
		const [existing] = await db.select().from(pairCode).where(eq(pairCode.code, code));
		if (!existing) {
			await db.insert(pairCode).values({ code, kidId, label: label.trim() || 'iPad', expiresAt });
			return { code, expiresAt };
		}
	}
	throw new Error('Could not generate a unique pairing code');
}

/** Redeems a 6-digit pairing code and creates a long-lived device session for that kid. */
export async function redeemPairCode(db: DB, rawCode: string, now = new Date()) {
	const code = rawCode.replace(/\D/g, '');
	if (code.length !== 6) return null;

	const [row] = await db
		.select()
		.from(pairCode)
		.where(and(eq(pairCode.code, code), gt(pairCode.expiresAt, now.toISOString())));
	if (!row) return null;

	const token = randomToken();
	const tokenHash = await sha256(token);
	const expiresAt = new Date(now.getTime() + KID_DEVICE_DAYS * DAY);

	await db.batch([
		db.delete(pairCode).where(eq(pairCode.code, code)),
		db.insert(device).values({
			kidId: row.kidId,
			tokenHash,
			label: row.label,
			createdAt: now.toISOString(),
			expiresAt: expiresAt.toISOString()
		})
	]);

	return { token, expiresAt, kidId: row.kidId };
}

/** Validates a paired kid device cookie. */
export async function validateKidDevice(
	db: DB,
	token: string,
	now = new Date()
): Promise<{ kid: SessionKid; expiresAt: Date; renewed: boolean } | null> {
	const tokenHash = await sha256(token);
	const [row] = await db
		.select({
			deviceId: device.id,
			expiresAt: device.expiresAt,
			kid: {
				id: kid.id,
				name: kid.name,
				avatar: kid.avatar,
				color: kid.color,
				dailyLimit: kid.dailyLimit
			}
		})
		.from(device)
		.innerJoin(kid, eq(device.kidId, kid.id))
		.where(
			and(
				eq(device.tokenHash, tokenHash),
				isNull(device.revokedAt),
				gt(device.expiresAt, now.toISOString())
			)
		);
	if (!row) return null;

	let expiresAt = new Date(row.expiresAt);
	const renewed = expiresAt.getTime() - now.getTime() < KID_RENEW_WITHIN_DAYS * DAY;
	if (renewed) {
		expiresAt = new Date(now.getTime() + KID_DEVICE_DAYS * DAY);
		await db
			.update(device)
			.set({ expiresAt: expiresAt.toISOString() })
			.where(eq(device.id, row.deviceId));
	}
	return { kid: { ...row.kid, deviceId: row.deviceId }, expiresAt, renewed };
}

export async function revokeKidDeviceByToken(db: DB, token: string, now = new Date()) {
	await db
		.update(device)
		.set({ revokedAt: now.toISOString() })
		.where(eq(device.tokenHash, await sha256(token)));
}

export function setKidCookie(cookies: Cookies, token: string, expiresAt: Date) {
	cookies.set(KID_COOKIE, token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		expires: expiresAt
	});
}
