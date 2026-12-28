CREATE TABLE "server_webhook_sends" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"webhook_id" uuid NOT NULL,
	"keys" text[] DEFAULT '{}' NOT NULL,
	"news" jsonb NOT NULL,
	"state" text DEFAULT 'waiting' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "server_webhooks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"format" text NOT NULL,
	"address" text NOT NULL,
	"secret" text,
	"host" text NOT NULL,
	"home" boolean DEFAULT false NOT NULL,
	"on" boolean DEFAULT true NOT NULL,
	"kinds" jsonb NOT NULL,
	"wrong" text,
	"sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "provider_items" ADD COLUMN "arrived_at" timestamp with time zone DEFAULT now();--> statement-breakpoint
-- What is here already is not news. Only what comes later starts empty.
ALTER TABLE "provider_items" ALTER COLUMN "arrived_at" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "server_webhook_sends" ADD CONSTRAINT "server_webhook_sends_webhook_id_server_webhooks_id_fk" FOREIGN KEY ("webhook_id") REFERENCES "public"."server_webhooks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "server_webhook_sends_idx" ON "server_webhook_sends" USING btree ("webhook_id","state","created_at");--> statement-breakpoint
CREATE INDEX "provider_items_arriving_idx" ON "provider_items" USING btree ("id") WHERE "provider_items"."arrived_at" is null and "provider_items"."kind" in ('movie','episode');--> statement-breakpoint
CREATE INDEX "provider_items_arrived_idx" ON "provider_items" USING btree ("arrived_at") WHERE "provider_items"."arrived_at" is not null;