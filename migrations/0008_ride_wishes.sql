CREATE TABLE `ride_wishes` (
	`trip_id` text NOT NULL,
	`email` text NOT NULL,
	`wish_email` text NOT NULL,
	PRIMARY KEY(`trip_id`, `email`, `wish_email`)
);
