CREATE TABLE `studio_device` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`kid_id` integer NOT NULL,
	`token_hash` text NOT NULL,
	`label` text NOT NULL,
	`created_at` text NOT NULL,
	`expires_at` text NOT NULL,
	`revoked_at` text,
	FOREIGN KEY (`kid_id`) REFERENCES `studio_kid`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `studio_device_token_hash_unique` ON `studio_device` (`token_hash`);--> statement-breakpoint
CREATE INDEX `studio_device_kid_idx` ON `studio_device` (`kid_id`);--> statement-breakpoint
CREATE TABLE `studio_kid` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`avatar` text DEFAULT '🚀' NOT NULL,
	`color` text DEFAULT '#5B4BFF' NOT NULL,
	`daily_limit` integer DEFAULT 30 NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `studio_message` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`project_id` text NOT NULL,
	`role` text NOT NULL,
	`content` text NOT NULL,
	`version_id` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `studio_project`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `studio_message_project_idx` ON `studio_message` (`project_id`,`id`);--> statement-breakpoint
CREATE TABLE `studio_pair_code` (
	`code` text PRIMARY KEY NOT NULL,
	`kid_id` integer NOT NULL,
	`label` text NOT NULL,
	`expires_at` text NOT NULL,
	FOREIGN KEY (`kid_id`) REFERENCES `studio_kid`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `studio_pair_code_kid_idx` ON `studio_pair_code` (`kid_id`);--> statement-breakpoint
CREATE TABLE `studio_project` (
	`id` text PRIMARY KEY NOT NULL,
	`kid_id` integer NOT NULL,
	`title` text NOT NULL,
	`emoji` text DEFAULT '🎮' NOT NULL,
	`shared` integer DEFAULT false NOT NULL,
	`current_version_id` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`kid_id`) REFERENCES `studio_kid`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `studio_project_kid_idx` ON `studio_project` (`kid_id`);--> statement-breakpoint
CREATE INDEX `studio_project_shared_idx` ON `studio_project` (`shared`,`updated_at`);--> statement-breakpoint
CREATE TABLE `studio_session` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` integer NOT NULL,
	`expires_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `studio_user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `studio_session_user_idx` ON `studio_session` (`user_id`);--> statement-breakpoint
CREATE TABLE `studio_usage` (
	`kid_id` integer NOT NULL,
	`day` text NOT NULL,
	`count` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`kid_id`, `day`),
	FOREIGN KEY (`kid_id`) REFERENCES `studio_kid`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `studio_user` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`email` text NOT NULL,
	`name` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `studio_user_email_unique` ON `studio_user` (`email`);--> statement-breakpoint
CREATE TABLE `studio_version` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`parent_version_id` text,
	`html` text NOT NULL,
	`summary` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `studio_project`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `studio_version_project_idx` ON `studio_version` (`project_id`,`created_at`);