import { describe, expect, it } from 'vitest';
import {
	createPairCode,
	createSession,
	redeemPairCode,
	revokeKidDeviceByToken,
	validateKidDevice,
	validateSession
} from './auth.ts';
import { kid, user } from './db/schema.ts';
import { testDb } from './test-db.ts';

describe('auth & kid device pairing', () => {
	it('creates and validates parent sessions', async () => {
		const db = await testDb();
		const [u] = await db
			.insert(user)
			.values({ email: 'parent@example.test', name: 'Alex' })
			.returning();

		const { token } = await createSession(db, u.id);
		const valid = await validateSession(db, token);
		expect(valid?.user.email).toBe('parent@example.test');
	});

	it('pairs a kid device once with a 6-digit code and supports revocation', async () => {
		const db = await testDb();
		const [k] = await db
			.insert(kid)
			.values({
				name: 'Sam',
				avatar: '🚀',
				color: '#5B4BFF',
				dailyLimit: 25,
				createdAt: new Date().toISOString()
			})
			.returning();

		const now = new Date('2026-06-01T10:00:00Z');
		const { code } = await createPairCode(db, k.id, 'Living Room iPad', now);
		expect(code).toMatch(/^\d{6}$/);

		// Expired code fails.
		const expired = await redeemPairCode(db, code, new Date('2026-06-01T10:20:00Z'));
		expect(expired).toBeNull();

		// Valid redemption creates a device session and consumes the code.
		const redeemed = await redeemPairCode(db, code, new Date('2026-06-01T10:05:00Z'));
		expect(redeemed).not.toBeNull();
		const replay = await redeemPairCode(db, code, new Date('2026-06-01T10:06:00Z'));
		expect(replay).toBeNull();

		// Device cookie validates cleanly.
		const session = await validateKidDevice(db, redeemed!.token, new Date('2026-06-01T10:06:00Z'));
		expect(session?.kid.name).toBe('Sam');
		expect(session?.kid.dailyLimit).toBe(25);

		// Revoking the device immediately invalidates it.
		await revokeKidDeviceByToken(db, redeemed!.token);
		const afterRevoke = await validateKidDevice(
			db,
			redeemed!.token,
			new Date('2026-06-01T10:07:00Z')
		);
		expect(afterRevoke).toBeNull();
	});
});
