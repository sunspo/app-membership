ALTER TABLE `membership_parcels` ADD COLUMN `titleholder_type` varchar(64) NOT NULL DEFAULT 'individual';
--> statement-breakpoint
ALTER TABLE `membership_parcels` ADD COLUMN `titleholder_name` longtext;
--> statement-breakpoint
ALTER TABLE `membership_people` ADD COLUMN `voting_title` varchar(191);
--> statement-breakpoint
ALTER TABLE `membership_people` ADD COLUMN `legal_notice_eligible` boolean NOT NULL DEFAULT true;
--> statement-breakpoint
ALTER TABLE `membership_people` ADD COLUMN `voting_eligible` boolean NOT NULL DEFAULT true;
--> statement-breakpoint
ALTER TABLE `membership_people` MODIFY COLUMN `email` longtext;
--> statement-breakpoint
ALTER TABLE `membership_people` MODIFY COLUMN `secondary_email` longtext;
--> statement-breakpoint
ALTER TABLE `membership_people` MODIFY COLUMN `legal_rep_email` longtext;
--> statement-breakpoint
UPDATE `membership_parcels`
SET `titleholder_type` = 'co_owners'
WHERE (
	SELECT COUNT(*) FROM `membership_people` WHERE `membership_people`.`parcel_id` = `membership_parcels`.`id`
) > 1;
--> statement-breakpoint
UPDATE `membership_parcels`
SET `titleholder_name` = (
	SELECT `name` FROM `membership_people`
	WHERE `membership_people`.`parcel_id` = `membership_parcels`.`id`
	ORDER BY `name`
	LIMIT 1
)
WHERE `titleholder_name` IS NULL;
--> statement-breakpoint
UPDATE `membership_people`
SET `voting_title` = CASE
	WHEN (
		SELECT `titleholder_type` FROM `membership_parcels` WHERE `membership_parcels`.`id` = `membership_people`.`parcel_id`
	) = 'co_owners' THEN 'Co-owner'
	ELSE 'Owner'
END
WHERE `voting_title` IS NULL;
--> statement-breakpoint
UPDATE `membership_people`
SET `legal_notice_eligible` = true, `voting_eligible` = true;
