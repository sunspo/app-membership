CREATE TABLE IF NOT EXISTS `membership_parcel_revisions` (
	`id` text PRIMARY KEY NOT NULL,
	`parcel_id` text NOT NULL,
	`recorded_at` integer NOT NULL,
	`actor_user_id` text,
	`removed` integer NOT NULL DEFAULT 0,
	`snapshot` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `membership_parcel_revisions_idx` ON `membership_parcel_revisions` (`parcel_id`, `recorded_at`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `membership_person_revisions` (
	`id` text PRIMARY KEY NOT NULL,
	`person_id` text NOT NULL,
	`recorded_at` integer NOT NULL,
	`actor_user_id` text,
	`removed` integer NOT NULL DEFAULT 0,
	`snapshot` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `membership_person_revisions_idx` ON `membership_person_revisions` (`person_id`, `recorded_at`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `membership_officer_revisions` (
	`id` text PRIMARY KEY NOT NULL,
	`officer_id` text NOT NULL,
	`recorded_at` integer NOT NULL,
	`actor_user_id` text,
	`removed` integer NOT NULL DEFAULT 0,
	`snapshot` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `membership_officer_revisions_idx` ON `membership_officer_revisions` (`officer_id`, `recorded_at`);
--> statement-breakpoint
INSERT INTO `membership_parcel_revisions` (`id`, `parcel_id`, `recorded_at`, `actor_user_id`, `removed`, `snapshot`)
SELECT
	'mpr_' || `id`,
	`id`,
	`updated_at`,
	NULL,
	0,
	'{"propertyAddress":' || json_quote(`property_address`) || ',"occupancy":' || json_quote(`occupancy`) || '}'
FROM `membership_parcels`
WHERE NOT EXISTS (
	SELECT 1 FROM `membership_parcel_revisions` `r` WHERE `r`.`parcel_id` = `membership_parcels`.`id`
);
--> statement-breakpoint
INSERT INTO `membership_person_revisions` (`id`, `person_id`, `recorded_at`, `actor_user_id`, `removed`, `snapshot`)
SELECT
	'mbrr_' || `id`,
	`id`,
	`updated_at`,
	NULL,
	0,
	'{"parcelId":' || json_quote(`parcel_id`)
		|| ',"name":' || json_quote(`name`)
		|| ',"mailingAddress":' || CASE WHEN `mailing_address` IS NULL THEN 'null' ELSE json_quote(`mailing_address`) END
		|| ',"email":' || CASE WHEN `email` IS NULL THEN 'null' ELSE json_quote(`email`) END
		|| ',"emailValid":' || CASE WHEN `email_valid` THEN 'true' ELSE 'false' END
		|| ',"preferredDelivery":' || json_quote(`preferred_delivery`)
		|| ',"alternateDelivery":' || CASE WHEN `alternate_delivery` IS NULL THEN 'null' ELSE json_quote(`alternate_delivery`) END
		|| ',"alternateAddress":' || CASE WHEN `alternate_address` IS NULL THEN 'null' ELSE json_quote(`alternate_address`) END
		|| ',"legalRepName":' || CASE WHEN `legal_rep_name` IS NULL THEN 'null' ELSE json_quote(`legal_rep_name`) END
		|| ',"legalRepAddress":' || CASE WHEN `legal_rep_address` IS NULL THEN 'null' ELSE json_quote(`legal_rep_address`) END
		|| ',"legalRepEmail":' || CASE WHEN `legal_rep_email` IS NULL THEN 'null' ELSE json_quote(`legal_rep_email`) END
		|| ',"listOptOut":' || CASE WHEN `list_opt_out` THEN 'true' ELSE 'false' END
		|| ',"secondaryEmail":' || CASE WHEN `secondary_email` IS NULL THEN 'null' ELSE json_quote(`secondary_email`) END
		|| ',"secondaryMailingAddress":' || CASE WHEN `secondary_mailing_address` IS NULL THEN 'null' ELSE json_quote(`secondary_mailing_address`) END
		|| ',"solicitedAt":' || CASE WHEN `solicited_at` IS NULL THEN 'null' ELSE CAST(`solicited_at` AS TEXT) END
		|| '}'
FROM `membership_people`
WHERE NOT EXISTS (
	SELECT 1 FROM `membership_person_revisions` `r` WHERE `r`.`person_id` = `membership_people`.`id`
);
--> statement-breakpoint
INSERT INTO `membership_officer_revisions` (`id`, `officer_id`, `recorded_at`, `actor_user_id`, `removed`, `snapshot`)
SELECT
	'mor_' || `id`,
	`id`,
	COALESCE(`started_at`, 0),
	NULL,
	0,
	'{"office":' || json_quote(`office`)
		|| ',"name":' || json_quote(`name`)
		|| ',"email":' || CASE WHEN `email` IS NULL THEN 'null' ELSE json_quote(`email`) END
		|| ',"userId":' || CASE WHEN `user_id` IS NULL THEN 'null' ELSE json_quote(`user_id`) END
		|| ',"startedAt":' || CASE WHEN `started_at` IS NULL THEN 'null' ELSE CAST(`started_at` AS TEXT) END
		|| ',"endedAt":' || CASE WHEN `ended_at` IS NULL THEN 'null' ELSE CAST(`ended_at` AS TEXT) END
		|| '}'
FROM `membership_officers`
WHERE NOT EXISTS (
	SELECT 1 FROM `membership_officer_revisions` `r` WHERE `r`.`officer_id` = `membership_officers`.`id`
);
