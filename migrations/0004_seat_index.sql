ALTER TABLE `seats` ADD `seat_index` integer;--> statement-breakpoint
CREATE UNIQUE INDEX `seat_once` ON `seats` (`trip_id`,`direction`,`vehicle_id`,`seat_index`);