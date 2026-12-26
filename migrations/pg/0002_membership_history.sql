CREATE TABLE IF NOT EXISTS "membership_parcel_revisions" (
	"id" text PRIMARY KEY NOT NULL,
	"parcel_id" text NOT NULL,
	"recorded_at" bigint NOT NULL,
	"actor_user_id" text,
	"removed" boolean NOT NULL DEFAULT false,
	"snapshot" text NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "membership_parcel_revisions_idx" ON "membership_parcel_revisions" ("parcel_id", "recorded_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "membership_person_revisions" (
	"id" text PRIMARY KEY NOT NULL,
	"person_id" text NOT NULL,
	"recorded_at" bigint NOT NULL,
	"actor_user_id" text,
	"removed" boolean NOT NULL DEFAULT false,
	"snapshot" text NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "membership_person_revisions_idx" ON "membership_person_revisions" ("person_id", "recorded_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "membership_officer_revisions" (
	"id" text PRIMARY KEY NOT NULL,
	"officer_id" text NOT NULL,
	"recorded_at" bigint NOT NULL,
	"actor_user_id" text,
	"removed" boolean NOT NULL DEFAULT false,
	"snapshot" text NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "membership_officer_revisions_idx" ON "membership_officer_revisions" ("officer_id", "recorded_at");
--> statement-breakpoint
INSERT INTO "membership_parcel_revisions" ("id", "parcel_id", "recorded_at", "actor_user_id", "removed", "snapshot")
SELECT
	'mpr_' || "id",
	"id",
	"updated_at",
	NULL,
	false,
	'{"propertyAddress":' || to_json("property_address")::text || ',"occupancy":' || to_json("occupancy")::text || '}'
FROM "membership_parcels"
WHERE NOT EXISTS (
	SELECT 1 FROM "membership_parcel_revisions" "r" WHERE "r"."parcel_id" = "membership_parcels"."id"
);
--> statement-breakpoint
INSERT INTO "membership_person_revisions" ("id", "person_id", "recorded_at", "actor_user_id", "removed", "snapshot")
SELECT
	'mbrr_' || "id",
	"id",
	"updated_at",
	NULL,
	false,
	'{"parcelId":' || to_json("parcel_id")::text
		|| ',"name":' || to_json("name")::text
		|| ',"mailingAddress":' || CASE WHEN "mailing_address" IS NULL THEN 'null' ELSE to_json("mailing_address")::text END
		|| ',"email":' || CASE WHEN "email" IS NULL THEN 'null' ELSE to_json("email")::text END
		|| ',"emailValid":' || CASE WHEN "email_valid" THEN 'true' ELSE 'false' END
		|| ',"preferredDelivery":' || to_json("preferred_delivery")::text
		|| ',"alternateDelivery":' || CASE WHEN "alternate_delivery" IS NULL THEN 'null' ELSE to_json("alternate_delivery")::text END
		|| ',"alternateAddress":' || CASE WHEN "alternate_address" IS NULL THEN 'null' ELSE to_json("alternate_address")::text END
		|| ',"legalRepName":' || CASE WHEN "legal_rep_name" IS NULL THEN 'null' ELSE to_json("legal_rep_name")::text END
		|| ',"legalRepAddress":' || CASE WHEN "legal_rep_address" IS NULL THEN 'null' ELSE to_json("legal_rep_address")::text END
		|| ',"legalRepEmail":' || CASE WHEN "legal_rep_email" IS NULL THEN 'null' ELSE to_json("legal_rep_email")::text END
		|| ',"listOptOut":' || CASE WHEN "list_opt_out" THEN 'true' ELSE 'false' END
		|| ',"secondaryEmail":' || CASE WHEN "secondary_email" IS NULL THEN 'null' ELSE to_json("secondary_email")::text END
		|| ',"secondaryMailingAddress":' || CASE WHEN "secondary_mailing_address" IS NULL THEN 'null' ELSE to_json("secondary_mailing_address")::text END
		|| ',"solicitedAt":' || CASE WHEN "solicited_at" IS NULL THEN 'null' ELSE "solicited_at"::text END
		|| '}'
FROM "membership_people"
WHERE NOT EXISTS (
	SELECT 1 FROM "membership_person_revisions" "r" WHERE "r"."person_id" = "membership_people"."id"
);
--> statement-breakpoint
INSERT INTO "membership_officer_revisions" ("id", "officer_id", "recorded_at", "actor_user_id", "removed", "snapshot")
SELECT
	'mor_' || "id",
	"id",
	COALESCE("started_at", 0),
	NULL,
	false,
	'{"office":' || to_json("office")::text
		|| ',"name":' || to_json("name")::text
		|| ',"email":' || CASE WHEN "email" IS NULL THEN 'null' ELSE to_json("email")::text END
		|| ',"userId":' || CASE WHEN "user_id" IS NULL THEN 'null' ELSE to_json("user_id")::text END
		|| ',"startedAt":' || CASE WHEN "started_at" IS NULL THEN 'null' ELSE "started_at"::text END
		|| ',"endedAt":' || CASE WHEN "ended_at" IS NULL THEN 'null' ELSE "ended_at"::text END
		|| '}'
FROM "membership_officers"
WHERE NOT EXISTS (
	SELECT 1 FROM "membership_officer_revisions" "r" WHERE "r"."officer_id" = "membership_officers"."id"
);
