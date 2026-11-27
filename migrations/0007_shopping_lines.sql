CREATE TABLE `shopping_lines` (
	`trip_id` text NOT NULL,
	`meal_id` text NOT NULL,
	`line` integer NOT NULL,
	`item` text DEFAULT '' NOT NULL,
	`qty` real,
	`unit` text DEFAULT '' NOT NULL,
	`shop` text DEFAULT '' NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	PRIMARY KEY(`trip_id`, `meal_id`, `line`)
);
