ALTER TABLE "playback_shares" ADD COLUMN "page" text DEFAULT 'classic' NOT NULL;--> statement-breakpoint
ALTER TABLE "playback_shares" ADD COLUMN "signed" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "playback_shares" ADD COLUMN "starts_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "share_viewers" ADD COLUMN "user_id" uuid;--> statement-breakpoint
ALTER TABLE "share_viewers" ADD COLUMN "name" text;--> statement-breakpoint
ALTER TABLE "share_viewers" ADD COLUMN "picture" text;--> statement-breakpoint
ALTER TABLE "share_viewers" ADD COLUMN "coming_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "share_viewers" ADD COLUMN "here_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "share_viewers" ADD COLUMN "stars" real;--> statement-breakpoint
ALTER TABLE "share_viewers" ADD COLUMN "felt" text;--> statement-breakpoint
ALTER TABLE "share_viewers" ADD COLUMN "words" text;--> statement-breakpoint
ALTER TABLE "share_viewers" ADD COLUMN "answered_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "share_viewers" ADD CONSTRAINT "share_viewers_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "playback_shares" ADD CONSTRAINT "playback_shares_page_check" CHECK ("playback_shares"."page" in ('classic','next'));