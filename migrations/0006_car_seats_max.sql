-- Personal cars have at most 4 seats (driver + 3). Larger answers become 4; seats beyond that are freed.
UPDATE `participants` SET `car_seats` = 4 WHERE `car_seats` > 4;--> statement-breakpoint
UPDATE `vehicles` SET `seats` = 4 WHERE `kind` = 'car' AND `seats` > 4;--> statement-breakpoint
DELETE FROM `seats` WHERE `seat_index` >= 4 AND EXISTS (
  SELECT 1 FROM `vehicles` v WHERE v.`trip_id` = `seats`.`trip_id` AND v.`id` = `seats`.`vehicle_id` AND v.`kind` = 'car'
);
