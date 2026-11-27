-- Seat numbers for rows from before 0004: drivers sit in seat 0.
UPDATE `seats` SET `seat_index` = 0 WHERE `is_driver` = 1 AND `seat_index` IS NULL;--> statement-breakpoint
-- Own-car owners drive their car both ways (unless going home on their own); add the missing way back.
INSERT OR IGNORE INTO `seats` (`trip_id`, `direction`, `email`, `vehicle_id`, `is_driver`, `seat_index`)
SELECT v.`trip_id`, 'back', v.`owner_email`, v.`id`, 1, 0
FROM `vehicles` v
JOIN `participants` p ON p.`trip_id` = v.`trip_id` AND p.`email` = v.`owner_email`
WHERE v.`kind` = 'car' AND p.`going` = 'yes' AND p.`travel_mode` = 'car' AND coalesce(p.`depart`, '') <> 'own';
