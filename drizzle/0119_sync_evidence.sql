CREATE TABLE "history_previews" (
	"connection_id" uuid PRIMARY KEY NOT NULL,
	"account_generation" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"fingerprint" text NOT NULL,
	"approved" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "jellyfin_catalogue_issues" ADD COLUMN "resolution_hash" text;--> statement-breakpoint
ALTER TABLE "jellyfin_catalogue_issues" ADD COLUMN "retry_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "reconciliation_intents" ADD COLUMN "account_generation" uuid;--> statement-breakpoint
ALTER TABLE "reconciliation_intents" ADD COLUMN "delivery" jsonb;--> statement-breakpoint
ALTER TABLE "history_previews" ADD CONSTRAINT "history_previews_connection_id_provider_connections_id_fk" FOREIGN KEY ("connection_id") REFERENCES "public"."provider_connections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "history_previews" ADD CONSTRAINT "history_previews_account_id_sync_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."sync_accounts"("id") ON DELETE cascade ON UPDATE no action;