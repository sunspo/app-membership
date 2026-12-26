CREATE TABLE IF NOT EXISTS `membership_parcels` (
	`id` varchar(191) NOT NULL,
	`property_address` longtext NOT NULL,
	`occupancy` varchar(64) NOT NULL DEFAULT 'owner_occupied',
	`created_at` bigint NOT NULL,
	`updated_at` bigint NOT NULL,
	CONSTRAINT `membership_parcels_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `membership_people` (
	`id` varchar(191) NOT NULL,
	`parcel_id` varchar(191) NOT NULL,
	`name` longtext NOT NULL,
	`mailing_address` longtext,
	`email` varchar(191),
	`email_valid` boolean NOT NULL DEFAULT true,
	`preferred_delivery` varchar(64) NOT NULL DEFAULT 'mail',
	`alternate_delivery` varchar(64),
	`alternate_address` longtext,
	`legal_rep_name` longtext,
	`legal_rep_address` longtext,
	`legal_rep_email` varchar(191),
	`list_opt_out` boolean NOT NULL DEFAULT false,
	`secondary_email` varchar(191),
	`secondary_mailing_address` longtext,
	`solicited_at` bigint,
	`updated_at` bigint NOT NULL,
	CONSTRAINT `membership_people_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `membership_people_parcel_idx` ON `membership_people` (`parcel_id`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `membership_officers` (
	`id` varchar(191) NOT NULL,
	`user_id` varchar(191),
	`office` varchar(191) NOT NULL,
	`name` longtext NOT NULL,
	`email` varchar(191),
	`started_at` bigint,
	`ended_at` bigint,
	CONSTRAINT `membership_officers_id` PRIMARY KEY(`id`)
);
