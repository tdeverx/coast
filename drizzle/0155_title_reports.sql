CREATE TABLE "title_report_people" (
	"report_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "title_report_people_report_id_user_id_pk" PRIMARY KEY("report_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "title_report_words" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"report_id" uuid NOT NULL,
	"user_id" uuid,
	"name" text,
	"body" text NOT NULL,
	"seerr_comment_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "title_report_words_body" CHECK (char_length("title_report_words"."body") between 1 and 2000 and btrim("title_report_words"."body") <> '')
);
--> statement-breakpoint
CREATE TABLE "title_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"work_id" uuid NOT NULL,
	"part_id" uuid,
	"season" integer,
	"episode" integer,
	"user_id" uuid,
	"about" text NOT NULL,
	"sign" text NOT NULL,
	"moment" integer,
	"device" text,
	"delivery" text,
	"stage" text DEFAULT 'told' NOT NULL,
	"reason" text,
	"stage_at" timestamp with time zone DEFAULT now() NOT NULL,
	"stage_by" uuid,
	"seerr_instance_id" uuid,
	"seerr_issue_id" integer,
	"seerr_open" boolean,
	"seerr_updated" text,
	"seerr_off" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "title_reports_about" CHECK ("title_reports"."about" in ('picture','sound','subtitles','pages','lyrics','other')),
	CONSTRAINT "title_reports_stage" CHECK ("title_reports"."stage" in ('told','looking','fixed','good','no')),
	CONSTRAINT "title_reports_moment" CHECK ("title_reports"."moment" >= 0),
	CONSTRAINT "title_reports_reason" CHECK (char_length("title_reports"."reason") between 1 and 2000)
);
--> statement-breakpoint
ALTER TABLE "title_report_people" ADD CONSTRAINT "title_report_people_report_id_title_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."title_reports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "title_report_people" ADD CONSTRAINT "title_report_people_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "title_report_words" ADD CONSTRAINT "title_report_words_report_id_title_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."title_reports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "title_report_words" ADD CONSTRAINT "title_report_words_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "title_reports" ADD CONSTRAINT "title_reports_work_id_works_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."works"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "title_reports" ADD CONSTRAINT "title_reports_part_id_media_id_fk" FOREIGN KEY ("part_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "title_reports" ADD CONSTRAINT "title_reports_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "title_reports" ADD CONSTRAINT "title_reports_stage_by_users_id_fk" FOREIGN KEY ("stage_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "title_reports" ADD CONSTRAINT "title_reports_seerr_instance_id_provider_instances_id_fk" FOREIGN KEY ("seerr_instance_id") REFERENCES "public"."provider_instances"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "title_report_people_user_idx" ON "title_report_people" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "title_report_words_report_idx" ON "title_report_words" USING btree ("report_id","created_at","id");--> statement-breakpoint
CREATE UNIQUE INDEX "title_report_words_seerr_unique" ON "title_report_words" USING btree ("report_id","seerr_comment_id") WHERE "title_report_words"."seerr_comment_id" is not null;--> statement-breakpoint
CREATE INDEX "title_reports_work_idx" ON "title_reports" USING btree ("work_id","created_at");--> statement-breakpoint
CREATE INDEX "title_reports_open_idx" ON "title_reports" USING btree ("created_at") WHERE "title_reports"."stage" in ('told','looking');--> statement-breakpoint
CREATE UNIQUE INDEX "title_reports_seerr_unique" ON "title_reports" USING btree ("seerr_instance_id","seerr_issue_id") WHERE "title_reports"."seerr_issue_id" is not null;