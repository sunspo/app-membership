
CREATE TABLE IF NOT EXISTS "membership_parcels" (
	"id" text PRIMARY KEY NOT NULL,
	"property_address" text NOT NULL,
	"occupancy" text NOT NULL DEFAULT 'owner_occupied',
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "membership_people" (
	"id" text PRIMARY KEY NOT NULL,
	"parcel_id" text NOT NULL,
	"name" text NOT NULL,
	"mailing_address" text,
	"email" text,
	"email_valid" boolean NOT NULL DEFAULT true,
	"preferred_delivery" text NOT NULL DEFAULT 'mail',
	"alternate_delivery" text,
	"alternate_address" text,
	"legal_rep_name" text,
	"legal_rep_address" text,
	"legal_rep_email" text,
	"list_opt_out" boolean NOT NULL DEFAULT false,
	"secondary_email" text,
	"secondary_mailing_address" text,
	"solicited_at" bigint,
	"updated_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "membership_people_parcel_idx" ON "membership_people" ("parcel_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "membership_officers" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text,
	"office" text NOT NULL,
	"name" text NOT NULL,
	"email" text,
	"started_at" bigint,
	"ended_at" bigint
);
