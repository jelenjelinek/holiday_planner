CREATE TABLE `audit_log` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`actor` text NOT NULL,
	`action` text NOT NULL,
	`entity` text NOT NULL,
	`entity_id` text,
	`data` text
);
--> statement-breakpoint
CREATE TABLE `bed_assignments` (
	`trip_id` text NOT NULL,
	`room_id` text NOT NULL,
	`bed_index` integer NOT NULL,
	`email` text NOT NULL,
	PRIMARY KEY(`trip_id`, `room_id`, `bed_index`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `bed_one_per_person` ON `bed_assignments` (`trip_id`,`email`);--> statement-breakpoint
CREATE TABLE `employees` (
	`email` text PRIMARY KEY NOT NULL,
	`first_name` text NOT NULL,
	`last_name` text NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`imported_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `gear_items` (
	`trip_id` text NOT NULL,
	`id` text NOT NULL,
	`name` text NOT NULL,
	`source` text NOT NULL,
	`carrier_email` text,
	`at_house` integer DEFAULT false NOT NULL,
	`back_home` integer DEFAULT false NOT NULL,
	PRIMARY KEY(`trip_id`, `id`)
);
--> statement-breakpoint
CREATE TABLE `meal_ingredients` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`trip_id` text NOT NULL,
	`meal_id` text NOT NULL,
	`item` text NOT NULL,
	`qty` real NOT NULL,
	`unit` text NOT NULL,
	`shop` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `meals` (
	`trip_id` text NOT NULL,
	`id` text NOT NULL,
	`day` text NOT NULL,
	`slot` text NOT NULL,
	`time` text NOT NULL,
	`clean_time` text NOT NULL,
	`dish` text NOT NULL,
	`need_cook` integer NOT NULL,
	`need_clean` integer NOT NULL,
	`base_servings` integer NOT NULL,
	`vegetarian_option` integer DEFAULT false NOT NULL,
	`vegan_option` integer DEFAULT false NOT NULL,
	PRIMARY KEY(`trip_id`, `id`),
	FOREIGN KEY (`trip_id`) REFERENCES `trips`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `participants` (
	`trip_id` text NOT NULL,
	`email` text NOT NULL,
	`nickname` text,
	`going` text,
	`arrive` text,
	`depart` text,
	`activities` text DEFAULT '[]' NOT NULL,
	`skipass` integer,
	`home_place` text,
	`home_lon` real,
	`home_lat` real,
	`travel_mode` text,
	`car_seats` integer,
	`roof_box` integer DEFAULT false NOT NULL,
	`licence` integer,
	`van_driver` integer DEFAULT false NOT NULL,
	`diet` text DEFAULT '[]' NOT NULL,
	`allergy` text DEFAULT '' NOT NULL,
	`drinks` text DEFAULT '[]' NOT NULL,
	`ladies_room` integer,
	`snores` integer DEFAULT false NOT NULL,
	`gear_note` text DEFAULT '' NOT NULL,
	`step` integer DEFAULT 0 NOT NULL,
	`submitted_at` text,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	PRIMARY KEY(`trip_id`, `email`),
	FOREIGN KEY (`trip_id`) REFERENCES `trips`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `roommate_wishes` (
	`trip_id` text NOT NULL,
	`email` text NOT NULL,
	`wish_email` text NOT NULL,
	PRIMARY KEY(`trip_id`, `email`, `wish_email`)
);
--> statement-breakpoint
CREATE TABLE `rooms` (
	`trip_id` text NOT NULL,
	`id` text NOT NULL,
	`name` text NOT NULL,
	`building` text NOT NULL,
	`floor` text NOT NULL,
	`beds` integer NOT NULL,
	`extra_beds` integer DEFAULT 0 NOT NULL,
	`ladies_only` integer DEFAULT false NOT NULL,
	PRIMARY KEY(`trip_id`, `id`),
	FOREIGN KEY (`trip_id`) REFERENCES `trips`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `seats` (
	`trip_id` text NOT NULL,
	`direction` text NOT NULL,
	`email` text NOT NULL,
	`vehicle_id` text NOT NULL,
	`is_driver` integer DEFAULT false NOT NULL,
	PRIMARY KEY(`trip_id`, `direction`, `email`)
);
--> statement-breakpoint
CREATE TABLE `shifts` (
	`trip_id` text NOT NULL,
	`meal_id` text NOT NULL,
	`email` text NOT NULL,
	`role` text NOT NULL,
	PRIMARY KEY(`trip_id`, `meal_id`, `email`)
);
--> statement-breakpoint
CREATE TABLE `shopping_extras` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`trip_id` text NOT NULL,
	`item` text NOT NULL,
	`qty` real NOT NULL,
	`unit` text NOT NULL,
	`shop` text NOT NULL,
	`buyer_email` text,
	`bought` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `trips` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`place` text NOT NULL,
	`start_date` text NOT NULL,
	`days` text NOT NULL,
	`registration_opens` text NOT NULL,
	`registration_closes` text NOT NULL,
	`registration_override` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `vehicles` (
	`trip_id` text NOT NULL,
	`id` text NOT NULL,
	`kind` text NOT NULL,
	`name` text NOT NULL,
	`seats` integer NOT NULL,
	`owner_email` text,
	`from_place` text NOT NULL,
	`depart_to` text DEFAULT '' NOT NULL,
	`depart_back` text DEFAULT '' NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	PRIMARY KEY(`trip_id`, `id`)
);
