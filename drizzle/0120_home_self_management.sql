CREATE TABLE "home_profile_legacy" (
	"profile_id" uuid PRIMARY KEY NOT NULL,
	"owner_id" uuid NOT NULL,
	"member_id" uuid,
	"name" text NOT NULL,
	"artwork" text,
	"owner_profile" boolean NOT NULL,
	"unlinked" boolean NOT NULL,
	"linked_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "home_remembered_accounts" (
	"session_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "home_remembered_accounts_session_id_user_id_pk" PRIMARY KEY("session_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "profile_pins" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"pin_hash" text NOT NULL,
	"failures" integer DEFAULT 0 NOT NULL,
	"retry_at" timestamp with time zone
);
--> statement-breakpoint
-- An account is in one home. Somebody who already runs a home with other people stays there;
-- otherwise the earliest link stays. Every previous link, name and image is kept in this record.
INSERT INTO "home_profile_legacy"
SELECT p."id",p."owner_id",p."member_id",p."name",p."artwork",p."owner_profile",
  coalesce(m."password_hash" IS NOT NULL AND (
    EXISTS (SELECT 1 FROM "home_profiles" o WHERE o."owner_id"=p."member_id" AND NOT o."owner_profile")
    OR EXISTS (SELECT 1 FROM "home_profiles" e WHERE e."member_id"=p."member_id" AND (e."created_at",e."id")<(p."created_at",p."id"))
  ),false),p."created_at"
FROM "home_profiles" p LEFT JOIN "users" m ON m."id"=p."member_id";--> statement-breakpoint
-- The PIN now belongs to the account: its own profile's first, then the kept link's, then the oldest.
INSERT INTO "profile_pins"
SELECT DISTINCT ON (coalesce(p."member_id",p."owner_id")) coalesce(p."member_id",p."owner_id"),p."pin_hash",p."pin_failures",p."pin_retry_at"
FROM "home_profiles" p JOIN "home_profile_legacy" l ON l."profile_id"=p."id"
WHERE p."pin_hash" IS NOT NULL
ORDER BY coalesce(p."member_id",p."owner_id"),l."owner_profile" DESC,l."unlinked",l."linked_at",l."profile_id";--> statement-breakpoint
-- An existing account image wins. Home images fill a gap in the same order as PINs.
UPDATE "users" u SET "settings"=u."settings" || jsonb_build_object('profile',
  coalesce(u."settings"->'profile','{}'::jsonb) || jsonb_build_object('avatar',chosen."artwork"))
FROM (
  SELECT DISTINCT ON (coalesce(l."member_id",l."owner_id")) coalesce(l."member_id",l."owner_id") AS "user_id",l."artwork"
  FROM "home_profile_legacy" l WHERE l."artwork" IS NOT NULL
  ORDER BY coalesce(l."member_id",l."owner_id"),l."owner_profile" DESC,l."unlinked",l."linked_at",l."profile_id"
) chosen
WHERE u."id"=chosen."user_id" AND nullif(u."settings"#>>'{profile,avatar}','') IS NULL;--> statement-breakpoint
-- Names follow the same rule. A managed profile's name was only ever set in its home.
UPDATE "users" u SET "settings"=u."settings" || jsonb_build_object('profile',
  coalesce(u."settings"->'profile','{}'::jsonb) || jsonb_build_object('displayName',chosen."name"))
FROM (
  SELECT DISTINCT ON (coalesce(l."member_id",l."owner_id")) coalesce(l."member_id",l."owner_id") AS "user_id",l."name"
  FROM "home_profile_legacy" l
  ORDER BY coalesce(l."member_id",l."owner_id"),l."owner_profile" DESC,l."unlinked",l."linked_at",l."profile_id"
) chosen
WHERE u."id"=chosen."user_id" AND (u."password_hash" IS NULL OR nullif(u."settings"#>>'{profile,displayName}','') IS NULL);--> statement-breakpoint
-- A device showing a removed link returns to the picker instead of being signed out.
UPDATE "sessions" s SET "home_picker"=true,"home_profile_id"=null,"home_owner_verified"=false,
  "previous_token_hash"=null,"previous_valid_until"=null
FROM "home_profile_legacy" l WHERE l."profile_id"=s."home_profile_id" AND (l."unlinked" OR l."owner_profile");--> statement-breakpoint
DELETE FROM "home_profiles" p USING "home_profile_legacy" l
WHERE l."profile_id"=p."id" AND (l."unlinked" OR l."owner_profile");--> statement-breakpoint
ALTER TABLE "home_profiles" DROP CONSTRAINT "home_profiles_name_check";--> statement-breakpoint
DROP INDEX "home_profiles_member_owner_idx";--> statement-breakpoint
DROP INDEX "home_profiles_primary_idx";--> statement-breakpoint
DROP INDEX "home_profiles_member_idx";--> statement-breakpoint
ALTER TABLE "home_profiles" ALTER COLUMN "member_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "home_profile_legacy" ADD CONSTRAINT "home_profile_legacy_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "home_profile_legacy" ADD CONSTRAINT "home_profile_legacy_member_id_users_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "home_remembered_accounts" ADD CONSTRAINT "home_remembered_accounts_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "home_remembered_accounts" ADD CONSTRAINT "home_remembered_accounts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profile_pins" ADD CONSTRAINT "profile_pins_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "home_profile_legacy_owner_idx" ON "home_profile_legacy" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "home_profile_legacy_member_idx" ON "home_profile_legacy" USING btree ("member_id");--> statement-breakpoint
CREATE INDEX "home_remembered_accounts_user_idx" ON "home_remembered_accounts" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "home_profiles_member_idx" ON "home_profiles" USING btree ("member_id");--> statement-breakpoint
ALTER TABLE "home_profiles" DROP COLUMN "name";--> statement-breakpoint
ALTER TABLE "home_profiles" DROP COLUMN "owner_profile";--> statement-breakpoint
ALTER TABLE "home_profiles" DROP COLUMN "pin_hash";--> statement-breakpoint
ALTER TABLE "home_profiles" DROP COLUMN "artwork";--> statement-breakpoint
ALTER TABLE "home_profiles" DROP COLUMN "pin_failures";--> statement-breakpoint
ALTER TABLE "home_profiles" DROP COLUMN "pin_retry_at";