ALTER TABLE `meals` ADD `menu` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `meals` ADD `menu_changed_by` text;--> statement-breakpoint
ALTER TABLE `meals` ADD `menu_changed_at` text;--> statement-breakpoint
ALTER TABLE `meals` ADD `menu_synced_at` text;