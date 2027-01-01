CREATE TABLE "discord_statuses" (
	"connection_id" uuid PRIMARY KEY NOT NULL,
	"token" text,
	"shown" jsonb,
	"sent_at" timestamp with time zone,
	"failures" integer DEFAULT 0 NOT NULL,
	"waits_until" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "discord_statuses" ADD CONSTRAINT "discord_statuses_connection_id_provider_connections_id_fk" FOREIGN KEY ("connection_id") REFERENCES "public"."provider_connections"("id") ON DELETE cascade ON UPDATE no action;