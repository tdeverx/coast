CREATE TABLE "watch_provider_links" (
	"account_id" uuid NOT NULL,
	"media_id" uuid NOT NULL,
	"reference" text NOT NULL,
	"watch_id" uuid,
	"jellyfin_observation" jsonb,
	"trakt_action" text,
	"linked_at" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
	CONSTRAINT "watch_provider_links_account_id_media_id_reference_pk" PRIMARY KEY("account_id","media_id","reference")
);
--> statement-breakpoint
ALTER TABLE "trakt_import_stages" ADD COLUMN "observation_started_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "watch_provider_links" ADD CONSTRAINT "watch_provider_links_account_id_sync_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."sync_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "watch_provider_links" ADD CONSTRAINT "watch_provider_links_media_id_works_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."works"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "watch_provider_links" ADD CONSTRAINT "watch_provider_links_watch_id_tracking_events_id_fk" FOREIGN KEY ("watch_id") REFERENCES "public"."tracking_events"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "watch_provider_links_watch_idx" ON "watch_provider_links" USING btree ("watch_id") WHERE "watch_provider_links"."watch_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "watch_provider_links_trakt_ref_idx" ON "watch_provider_links" USING btree ("account_id","reference") WHERE "watch_provider_links"."reference" ~ '^[0-9]+$';--> statement-breakpoint
CREATE INDEX "trakt_import_records_history_id_idx" ON "trakt_import_records" USING btree ("stage_id",("record"->>'id'));