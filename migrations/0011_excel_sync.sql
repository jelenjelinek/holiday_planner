CREATE TABLE `excel_sync` (
	`id` text PRIMARY KEY NOT NULL,
	`last_hash` text,
	`last_attempt_at` text,
	`last_written_at` text,
	`last_checked_at` text,
	`last_error` text
);
