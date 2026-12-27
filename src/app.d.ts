import type { DB } from '#lib/server/db/index.ts';
import type { SessionKid, SessionUser } from '#lib/server/auth.ts';

declare global {
	namespace App {
		interface Locals {
			db: DB;
			/** Signed-in parent (Google allowlist), if any. */
			user: SessionUser | null;
			/** Paired kid device session, if any. */
			kid: SessionKid | null;
		}
	}
}

export {};
