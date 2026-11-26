ALTER TABLE `participants` ADD `skipass_days` integer;--> statement-breakpoint
-- Keep "no ski pass" answers; a former "yes" does not say how many days, so it stays unanswered.
UPDATE `participants` SET `skipass_days` = 0 WHERE `skipass` = 0;
