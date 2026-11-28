-- Trips created before the cargo van existed: the template's 6-seat Van 1 becomes the 5-seat cargo van
-- (2 + 3 seats and a large cargo area). The vehicles.kind column is plain text, so no schema change is needed and
-- older code simply does not recognise the new kind. A fresh database has no trip yet, so this changes nothing there.
UPDATE `vehicles` SET `kind` = 'cargo', `seats` = 5, `name` = 'Cargo van' WHERE `id` = 'v1' AND `kind` = 'van' AND `seats` = 6;--> statement-breakpoint
-- Seats beyond the cargo van's five are freed (those people go back to waiting), as for cars in 0006.
DELETE FROM `seats` WHERE `seat_index` >= 5 AND EXISTS (
  SELECT 1 FROM `vehicles` v WHERE v.`trip_id` = `seats`.`trip_id` AND v.`id` = `seats`.`vehicle_id` AND v.`kind` = 'cargo'
);
