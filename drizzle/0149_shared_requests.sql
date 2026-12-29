ALTER TABLE "media_requests" ADD COLUMN "joined" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "media_requests" ADD COLUMN "bumped_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "request_follows" ADD COLUMN "mode" text DEFAULT 'new' NOT NULL;--> statement-breakpoint
ALTER TABLE "request_follows" ADD COLUMN "after_season" integer;--> statement-breakpoint
ALTER TABLE "request_follows" ADD COLUMN "looked_for" integer;