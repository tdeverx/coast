CREATE TABLE "trakt_catalogue_issues" (
	"instance_id" uuid NOT NULL,
	"external_id" text NOT NULL,
	"title" text NOT NULL,
	"kind" text NOT NULL,
	"show_title" text,
	"season_number" integer,
	"episode_number" integer,
	"provider_ids" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"reason" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "trakt_catalogue_issues_instance_id_kind_external_id_pk" PRIMARY KEY("instance_id","kind","external_id")
);
--> statement-breakpoint
ALTER TABLE "trakt_import_stages" ADD COLUMN "unmatched" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "trakt_catalogue_issues" ADD CONSTRAINT "trakt_catalogue_issues_instance_id_provider_instances_id_fk" FOREIGN KEY ("instance_id") REFERENCES "public"."provider_instances"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "trakt_catalogue_issues_recent_idx" ON "trakt_catalogue_issues" USING btree ("updated_at" DESC NULLS LAST,"instance_id","kind","external_id");