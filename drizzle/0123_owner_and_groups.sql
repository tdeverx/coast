CREATE TABLE "access_asks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"right" text NOT NULL,
	"value" jsonb NOT NULL,
	"why" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"settled_at" timestamp with time zone,
	"settled_by" uuid,
	"granted" boolean
);
--> statement-breakpoint
CREATE TABLE "access_exceptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"right" text NOT NULL,
	"value" jsonb NOT NULL,
	"back" jsonb,
	"until" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "invite_presets" ADD COLUMN "features" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "owner" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "group_id" uuid;--> statement-breakpoint
ALTER TABLE "access_asks" ADD CONSTRAINT "access_asks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access_asks" ADD CONSTRAINT "access_asks_settled_by_users_id_fk" FOREIGN KEY ("settled_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access_exceptions" ADD CONSTRAINT "access_exceptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access_exceptions" ADD CONSTRAINT "access_exceptions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "access_asks_open_idx" ON "access_asks" USING btree ("created_at") WHERE "access_asks"."settled_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "access_asks_one_open_idx" ON "access_asks" USING btree ("user_id","right") WHERE "access_asks"."settled_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "access_exceptions_one_idx" ON "access_exceptions" USING btree ("user_id","right");--> statement-breakpoint
CREATE INDEX "access_exceptions_due_idx" ON "access_exceptions" USING btree ("until") WHERE "access_exceptions"."until" is not null;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_group_id_invite_presets_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."invite_presets"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "users_owner_unique" ON "users" USING btree ("owner") WHERE "users"."owner";--> statement-breakpoint
CREATE INDEX "users_group_idx" ON "users" USING btree ("group_id") WHERE "users"."group_id" is not null;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_owner_check" CHECK (not "users"."owner" or ("users"."role" = 'admin' and not "users"."disabled" and "users"."membership_expires_at" is null));--> statement-breakpoint
-- There is always exactly one owner. On a server that existed before, it is the admin who has been there longest, who can hand the server over from People.
-- One who signs in with a Coast password goes first, because handing over asks for it.
UPDATE "users" SET "owner" = true WHERE "id" = (SELECT "id" FROM "users" WHERE "role" = 'admin' AND NOT "disabled" AND "membership_expires_at" IS NULL ORDER BY ("password_hash" IS NOT NULL) DESC, "created_at", "id" LIMIT 1);
