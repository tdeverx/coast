ALTER TABLE "list_items" ADD COLUMN "chapter" uuid;--> statement-breakpoint
ALTER TABLE "lists" ADD COLUMN "layout" text DEFAULT 'letters' NOT NULL;--> statement-breakpoint
ALTER TABLE "lists" ADD COLUMN "chapters" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "lists" ADD CONSTRAINT "lists_layout_check" CHECK ("lists"."layout" in ('letters','ranked','chapters'));--> statement-breakpoint
UPDATE "lists" SET "layout" = 'ranked' WHERE "playlist";