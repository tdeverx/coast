CREATE TABLE "home_remembered_accounts" (
	"session_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "home_remembered_accounts_session_id_user_id_pk" PRIMARY KEY("session_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "home_remembered_accounts" ADD CONSTRAINT "home_remembered_accounts_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "home_remembered_accounts" ADD CONSTRAINT "home_remembered_accounts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "home_remembered_accounts_user_idx" ON "home_remembered_accounts" USING btree ("user_id");--> statement-breakpoint
-- One image per account. Keep an existing account image over the home-only artwork.
UPDATE "users" u SET "settings"=u."settings" || jsonb_build_object('profile',
  coalesce(u."settings"->'profile','{}'::jsonb) || jsonb_build_object('avatar',p."artwork"))
FROM "home_profiles" p
WHERE u."id"=CASE WHEN p."owner_profile" THEN p."owner_id" ELSE p."member_id" END
  AND p."artwork" IS NOT NULL AND nullif(u."settings"#>>'{profile,avatar}','') IS NULL;--> statement-breakpoint
ALTER TABLE "home_profiles" DROP COLUMN "artwork";