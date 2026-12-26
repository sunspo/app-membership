CREATE TABLE IF NOT EXISTS `membership_parcel_revisions` (
	`id` varchar(191) NOT NULL,
	`parcel_id` varchar(191) NOT NULL,
	`recorded_at` bigint NOT NULL,
	`actor_user_id` varchar(191),
	`removed` boolean NOT NULL DEFAULT false,
	`snapshot` longtext NOT NULL,
	CONSTRAINT `membership_parcel_revisions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `membership_parcel_revisions_idx` ON `membership_parcel_revisions` (`parcel_id`, `recorded_at`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `membership_person_revisions` (
	`id` varchar(191) NOT NULL,
	`person_id` varchar(191) NOT NULL,
	`recorded_at` bigint NOT NULL,
	`actor_user_id` varchar(191),
	`removed` boolean NOT NULL DEFAULT false,
	`snapshot` longtext NOT NULL,
	CONSTRAINT `membership_person_revisions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `membership_person_revisions_idx` ON `membership_person_revisions` (`person_id`, `recorded_at`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `membership_officer_revisions` (
	`id` varchar(191) NOT NULL,
	`officer_id` varchar(191) NOT NULL,
	`recorded_at` bigint NOT NULL,
	`actor_user_id` varchar(191),
	`removed` boolean NOT NULL DEFAULT false,
	`snapshot` longtext NOT NULL,
	CONSTRAINT `membership_officer_revisions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `membership_officer_revisions_idx` ON `membership_officer_revisions` (`officer_id`, `recorded_at`);
--> statement-breakpoint
INSERT INTO `membership_parcel_revisions` (`id`, `parcel_id`, `recorded_at`, `actor_user_id`, `removed`, `snapshot`)
SELECT
	CONCAT('mpr_', `id`),
	`id`,
	`updated_at`,
	NULL,
	false,
	CONCAT('{"propertyAddress":', JSON_QUOTE(`property_address`), ',"occupancy":', JSON_QUOTE(`occupancy`), '}')
FROM `membership_parcels`
WHERE NOT EXISTS (
	SELECT 1 FROM `membership_parcel_revisions` `r` WHERE `r`.`parcel_id` = `membership_parcels`.`id`
);
--> statement-breakpoint
INSERT INTO `membership_person_revisions` (`id`, `person_id`, `recorded_at`, `actor_user_id`, `removed`, `snapshot`)
SELECT
	CONCAT('mbrr_', `id`),
	`id`,
	`updated_at`,
	NULL,
	false,
	CONCAT(
		'{"parcelId":', JSON_QUOTE(`parcel_id`),
		',"name":', JSON_QUOTE(`name`),
		',"mailingAddress":', IF(`mailing_address` IS NULL, 'null', JSON_QUOTE(`mailing_address`)),
		',"email":', IF(`email` IS NULL, 'null', JSON_QUOTE(`email`)),
		',"emailValid":', IF(`email_valid`, 'true', 'false'),
		',"preferredDelivery":', JSON_QUOTE(`preferred_delivery`),
		',"alternateDelivery":', IF(`alternate_delivery` IS NULL, 'null', JSON_QUOTE(`alternate_delivery`)),
		',"alternateAddress":', IF(`alternate_address` IS NULL, 'null', JSON_QUOTE(`alternate_address`)),
		',"legalRepName":', IF(`legal_rep_name` IS NULL, 'null', JSON_QUOTE(`legal_rep_name`)),
		',"legalRepAddress":', IF(`legal_rep_address` IS NULL, 'null', JSON_QUOTE(`legal_rep_address`)),
		',"legalRepEmail":', IF(`legal_rep_email` IS NULL, 'null', JSON_QUOTE(`legal_rep_email`)),
		',"listOptOut":', IF(`list_opt_out`, 'true', 'false'),
		',"secondaryEmail":', IF(`secondary_email` IS NULL, 'null', JSON_QUOTE(`secondary_email`)),
		',"secondaryMailingAddress":', IF(`secondary_mailing_address` IS NULL, 'null', JSON_QUOTE(`secondary_mailing_address`)),
		',"solicitedAt":', IF(`solicited_at` IS NULL, 'null', CAST(`solicited_at` AS CHAR)),
		'}'
	)
FROM `membership_people`
WHERE NOT EXISTS (
	SELECT 1 FROM `membership_person_revisions` `r` WHERE `r`.`person_id` = `membership_people`.`id`
);
--> statement-breakpoint
INSERT INTO `membership_officer_revisions` (`id`, `officer_id`, `recorded_at`, `actor_user_id`, `removed`, `snapshot`)
SELECT
	CONCAT('mor_', `id`),
	`id`,
	COALESCE(`started_at`, 0),
	NULL,
	false,
	CONCAT(
		'{"office":', JSON_QUOTE(`office`),
		',"name":', JSON_QUOTE(`name`),
		',"email":', IF(`email` IS NULL, 'null', JSON_QUOTE(`email`)),
		',"userId":', IF(`user_id` IS NULL, 'null', JSON_QUOTE(`user_id`)),
		',"startedAt":', IF(`started_at` IS NULL, 'null', CAST(`started_at` AS CHAR)),
		',"endedAt":', IF(`ended_at` IS NULL, 'null', CAST(`ended_at` AS CHAR)),
		'}'
	)
FROM `membership_officers`
WHERE NOT EXISTS (
	SELECT 1 FROM `membership_officer_revisions` `r` WHERE `r`.`officer_id` = `membership_officers`.`id`
);
