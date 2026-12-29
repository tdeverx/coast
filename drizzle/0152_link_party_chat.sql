ALTER TABLE "share_viewers" ADD COLUMN "removed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "synced_messages" ADD COLUMN "viewer_id" uuid;--> statement-breakpoint
ALTER TABLE "synced_messages" ADD CONSTRAINT "synced_messages_viewer_id_share_viewers_id_fk" FOREIGN KEY ("viewer_id") REFERENCES "public"."share_viewers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "synced_messages_viewer_idx" ON "synced_messages" USING btree ("viewer_id") WHERE "synced_messages"."viewer_id" is not null;