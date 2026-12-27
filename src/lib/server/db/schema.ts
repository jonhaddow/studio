import { index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/** Parents allowed to sign in with Google and manage profiles/devices. */
export const user = sqliteTable('studio_user', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	email: text('email').notNull().unique(),
	name: text('name').notNull()
});

/** Parent Google sign-in sessions (token stored as SHA-256 hex). */
export const session = sqliteTable(
	'studio_session',
	{
		id: text('id').primaryKey(),
		userId: integer('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		expiresAt: text('expires_at').notNull()
	},
	(t) => [index('studio_session_user_idx').on(t.userId)]
);

/** Kid profiles created by parents. */
export const kid = sqliteTable('studio_kid', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	name: text('name').notNull(),
	avatar: text('avatar').notNull().default('🚀'),
	color: text('color').notNull().default('#5B4BFF'),
	dailyLimit: integer('daily_limit').notNull().default(30),
	createdAt: text('created_at').notNull()
});

/** Long-lived paired kid devices (e.g. an iPad), revocable from Parent Mode. */
export const device = sqliteTable(
	'studio_device',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		kidId: integer('kid_id')
			.notNull()
			.references(() => kid.id, { onDelete: 'cascade' }),
		tokenHash: text('token_hash').notNull().unique(),
		label: text('label').notNull(),
		createdAt: text('created_at').notNull(),
		expiresAt: text('expires_at').notNull(),
		revokedAt: text('revoked_at')
	},
	(t) => [index('studio_device_kid_idx').on(t.kidId)]
);

/** Short-lived 6-digit one-time pairing codes for enrolling a kid's iPad. */
export const pairCode = sqliteTable(
	'studio_pair_code',
	{
		code: text('code').primaryKey(),
		kidId: integer('kid_id')
			.notNull()
			.references(() => kid.id, { onDelete: 'cascade' }),
		label: text('label').notNull(),
		expiresAt: text('expires_at').notNull()
	},
	(t) => [index('studio_pair_code_kid_idx').on(t.kidId)]
);

/** A game or mini-app created by a kid. */
export const project = sqliteTable(
	'studio_project',
	{
		id: text('id').primaryKey(),
		kidId: integer('kid_id')
			.notNull()
			.references(() => kid.id, { onDelete: 'cascade' }),
		title: text('title').notNull(),
		emoji: text('emoji').notNull().default('🎮'),
		shared: integer('shared', { mode: 'boolean' }).notNull().default(false),
		currentVersionId: text('current_version_id'),
		createdAt: text('created_at').notNull(),
		updatedAt: text('updated_at').notNull()
	},
	(t) => [
		index('studio_project_kid_idx').on(t.kidId),
		index('studio_project_shared_idx').on(t.shared, t.updatedAt)
	]
);

/** Every AI generation or template snapshot, enabling instant Undo. */
export const version = sqliteTable(
	'studio_version',
	{
		id: text('id').primaryKey(),
		projectId: text('project_id')
			.notNull()
			.references(() => project.id, { onDelete: 'cascade' }),
		parentVersionId: text('parent_version_id'),
		html: text('html').notNull(),
		summary: text('summary').notNull(),
		createdAt: text('created_at').notNull()
	},
	(t) => [index('studio_version_project_idx').on(t.projectId, t.createdAt)]
);

/** Chat history between a kid and the Studio AI for a project. */
export const message = sqliteTable(
	'studio_message',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		projectId: text('project_id')
			.notNull()
			.references(() => project.id, { onDelete: 'cascade' }),
		role: text('role').notNull(), // 'user' | 'assistant'
		content: text('content').notNull(),
		versionId: text('version_id'),
		createdAt: text('created_at').notNull()
	},
	(t) => [index('studio_message_project_idx').on(t.projectId, t.id)]
);

/** Daily AI prompt count per kid to enforce daily budgets. */
export const usage = sqliteTable(
	'studio_usage',
	{
		kidId: integer('kid_id')
			.notNull()
			.references(() => kid.id, { onDelete: 'cascade' }),
		day: text('day').notNull(), // YYYY-MM-DD (UTC)
		count: integer('count').notNull().default(0)
	},
	(t) => [primaryKey({ name: 'studio_usage_pk', columns: [t.kidId, t.day] })]
);

export type User = typeof user.$inferSelect;
export type Kid = typeof kid.$inferSelect;
export type Device = typeof device.$inferSelect;
export type Project = typeof project.$inferSelect;
export type Version = typeof version.$inferSelect;
export type Message = typeof message.$inferSelect;
