-- TMDB sometimes keeps a season as a show of its own. A link says which season of which show it also is.
-- Its episodes stay with their own show. Everything that asks for the episodes of a show reads them through the views below.
CREATE TABLE "show_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"root_id" uuid NOT NULL,
	"season_number" integer NOT NULL,
	"part_id" uuid NOT NULL,
	"part_season" integer DEFAULT 1 NOT NULL,
	"state" text DEFAULT 'linked' NOT NULL,
	"shown" text DEFAULT 'both' NOT NULL,
	"made_by" text DEFAULT 'coast' NOT NULL,
	"reason" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "show_links_state" CHECK ("show_links"."state" in ('linked','suggested','removed')),
	CONSTRAINT "show_links_shown" CHECK ("show_links"."shown" in ('both','all','together','own')),
	CONSTRAINT "show_links_made_by" CHECK ("show_links"."made_by" in ('coast','admin')),
	CONSTRAINT "show_links_not_self" CHECK ("show_links"."root_id" <> "show_links"."part_id"),
	CONSTRAINT "show_links_seasons" CHECK ("show_links"."season_number" > 0 and "show_links"."part_season" > 0)
);
--> statement-breakpoint
ALTER TABLE "jellyfin_catalogue_issues" ADD COLUMN "show_id" uuid;--> statement-breakpoint
ALTER TABLE "show_links" ADD CONSTRAINT "show_links_root_id_shows_media_id_fk" FOREIGN KEY ("root_id") REFERENCES "public"."shows"("media_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "show_links" ADD CONSTRAINT "show_links_part_id_shows_media_id_fk" FOREIGN KEY ("part_id") REFERENCES "public"."shows"("media_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "show_links_pair_unique" ON "show_links" USING btree ("root_id","season_number","part_id","part_season");--> statement-breakpoint
CREATE UNIQUE INDEX "show_links_root_unique" ON "show_links" USING btree ("root_id","season_number") WHERE "show_links"."state"='linked';--> statement-breakpoint
CREATE UNIQUE INDEX "show_links_part_unique" ON "show_links" USING btree ("part_id","part_season") WHERE "show_links"."state"='linked';--> statement-breakpoint
ALTER TABLE "jellyfin_catalogue_issues" ADD CONSTRAINT "jellyfin_catalogue_issues_show_id_shows_media_id_fk" FOREIGN KEY ("show_id") REFERENCES "public"."shows"("media_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- A season TMDB adds to the show itself always wins over a link.
CREATE VIEW "show_seasons" AS
  SELECT s.show_id, s.media_id, s.season_number, s.show_id AS home_id FROM seasons s
  UNION ALL
  SELECT l.root_id, s.media_id, l.season_number, s.show_id FROM show_links l
    JOIN seasons s ON s.show_id=l.part_id AND s.season_number=l.part_season
    WHERE l.state='linked' AND l.shown<>'own'
      AND NOT EXISTS (SELECT 1 FROM seasons own WHERE own.show_id=l.root_id AND own.season_number=l.season_number);--> statement-breakpoint
CREATE VIEW "show_episodes" AS
  SELECT e.show_id, e.media_id, e.season_id, e.season_number, e.episode_number, e.is_special, e.runtime_minutes, e.show_id AS home_id FROM episodes e
  UNION ALL
  SELECT l.root_id, e.media_id, e.season_id, l.season_number, e.episode_number, e.is_special, e.runtime_minutes, e.show_id FROM show_links l
    JOIN episodes e ON e.show_id=l.part_id AND e.season_number=l.part_season
    WHERE l.state='linked' AND l.shown<>'own'
      AND NOT EXISTS (SELECT 1 FROM seasons own WHERE own.show_id=l.root_id AND own.season_number=l.season_number);
