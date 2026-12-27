CREATE TABLE "universe_entries" (
	"universe_id" text NOT NULL,
	"key" text NOT NULL,
	"title_id" text NOT NULL,
	"season" integer,
	"position" integer NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"out" date,
	"weight" text NOT NULL,
	"strand" text NOT NULL,
	CONSTRAINT "universe_entries_universe_id_key_pk" PRIMARY KEY("universe_id","key")
);
--> statement-breakpoint
CREATE TABLE "universe_titles" (
	"id" text PRIMARY KEY NOT NULL,
	"media_kind" text,
	"tmdb_id" text,
	"imdb_id" text,
	"runtime_minutes" real,
	"episodes" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"listing" jsonb NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "universes" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"url" text,
	"position" integer DEFAULT 0 NOT NULL,
	"strands" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"orders" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"routes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "universe_entries" ADD CONSTRAINT "universe_entries_universe_id_universes_id_fk" FOREIGN KEY ("universe_id") REFERENCES "public"."universes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "universe_entries_title_idx" ON "universe_entries" USING btree ("title_id");--> statement-breakpoint
CREATE INDEX "universe_titles_tmdb_idx" ON "universe_titles" USING btree ("tmdb_id","media_kind");