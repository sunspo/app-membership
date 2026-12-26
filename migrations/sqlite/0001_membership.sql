
CREATE TABLE IF NOT EXISTS `membership_parcels` (
	`id` text PRIMARY KEY NOT NULL,
	`property_address` text NOT NULL,
	`occupancy` text NOT NULL DEFAULT 'owner_occupied',
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `membership_people` (
	`id` text PRIMARY KEY NOT NULL,
	`parcel_id` text NOT NULL,
	`name` text NOT NULL,
	`mailing_address` text,
	`email` text,
	`email_valid` integer NOT NULL DEFAULT 1,
	`preferred_delivery` text NOT NULL DEFAULT 'mail',
	`alternate_delivery` text,
	`alternate_address` text,
	`legal_rep_name` text,
	`legal_rep_address` text,
	`legal_rep_email` text,
	`list_opt_out` integer NOT NULL DEFAULT 0,
	`secondary_email` text,
	`secondary_mailing_address` text,
	`solicited_at` integer,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `membership_people_parcel_idx` ON `membership_people` (`parcel_id`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `membership_officers` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text,
	`office` text NOT NULL,
	`name` text NOT NULL,
	`email` text,
	`started_at` integer,
	`ended_at` integer
);
