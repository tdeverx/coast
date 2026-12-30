ALTER TABLE "playback_sessions" ADD COLUMN "wanted_bitrate" integer;--> statement-breakpoint
ALTER TABLE "playback_sessions" ADD COLUMN "shared_bitrate" integer;--> statement-breakpoint
ALTER TABLE "playback_sessions" ADD COLUMN "at_home" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "playback_sessions" ADD COLUMN "ended_by" text;