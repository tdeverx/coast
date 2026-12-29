ALTER TABLE "media_requests" ADD COLUMN "remove_watched" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "media_requests" ADD COLUMN "remove_told_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "request_follows" ADD COLUMN "remove_watched" boolean DEFAULT false NOT NULL;