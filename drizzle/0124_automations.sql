CREATE TABLE "account_standing" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"level" text DEFAULT 'good' NOT NULL,
	"worked" text,
	"watched" real DEFAULT 0 NOT NULL,
	"of" integer DEFAULT 0 NOT NULL,
	"by_hand" text,
	"worked_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "automation_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"automation_id" text NOT NULL,
	"key" text NOT NULL,
	"state" text DEFAULT 'going' NOT NULL,
	"about" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"at_step" text,
	"wake_at" timestamp with time zone,
	"title" text DEFAULT '' NOT NULL,
	"line" text DEFAULT '' NOT NULL,
	"ways" text[] DEFAULT '{}' NOT NULL,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "automation_runs_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "automations" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"icon" text NOT NULL,
	"about" text,
	"on" boolean DEFAULT false NOT NULL,
	"how" text DEFAULT 'try' NOT NULL,
	"locked" boolean DEFAULT false NOT NULL,
	"steps" jsonb NOT NULL,
	"skips" jsonb DEFAULT '{"people":[],"titles":[]}'::jsonb NOT NULL,
	"made_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "request_holds" (
	"request_id" uuid PRIMARY KEY NOT NULL,
	"automation_id" text NOT NULL,
	"why" text NOT NULL,
	"detail" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"retry_at" timestamp with time zone DEFAULT now() NOT NULL,
	"turn" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"released_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "account_standing" ADD CONSTRAINT "account_standing_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "automations" ADD CONSTRAINT "automations_made_by_users_id_fk" FOREIGN KEY ("made_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "request_holds" ADD CONSTRAINT "request_holds_request_id_media_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."media_requests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "automation_runs_of_idx" ON "automation_runs" USING btree ("automation_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "automation_runs_wake_idx" ON "automation_runs" USING btree ("wake_at") WHERE "automation_runs"."state" in ('waiting','asking');--> statement-breakpoint
CREATE INDEX "request_holds_waiting_idx" ON "request_holds" USING btree ("retry_at") WHERE "request_holds"."released_at" is null;