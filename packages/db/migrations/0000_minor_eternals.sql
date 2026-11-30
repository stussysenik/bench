CREATE TABLE `cards` (
	`id` text PRIMARY KEY NOT NULL,
	`shape_id` text NOT NULL,
	`fields` text NOT NULL,
	`rungs` text NOT NULL,
	`fragment_id` text,
	`state` text DEFAULT 'draft' NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`shape_id`) REFERENCES `shapes`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`fragment_id`) REFERENCES `fragments`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `fragments` (
	`id` text PRIMARY KEY NOT NULL,
	`source_id` text NOT NULL,
	`body` text NOT NULL,
	`region` text DEFAULT '' NOT NULL,
	`ord` integer NOT NULL,
	FOREIGN KEY (`source_id`) REFERENCES `sources`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `generations` (
	`id` text PRIMARY KEY NOT NULL,
	`shape_id` text NOT NULL,
	`provider` text NOT NULL,
	`status` text NOT NULL,
	`produced` integer NOT NULL,
	`rejected` integer NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`shape_id`) REFERENCES `shapes`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `shapes` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`voice` text NOT NULL,
	`fields` text NOT NULL,
	`rungs` text NOT NULL,
	`max_rungs` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `sources` (
	`id` text PRIMARY KEY NOT NULL,
	`type` text NOT NULL,
	`name` text NOT NULL,
	`meta` text DEFAULT '' NOT NULL,
	`created_at` text NOT NULL
);
