CREATE TABLE "title_makers" (
	"snapshot_id" uuid PRIMARY KEY NOT NULL,
	"work_id" uuid NOT NULL,
	"studio" text,
	"network" text
);
--> statement-breakpoint
ALTER TABLE "availability" ADD COLUMN "show_id" uuid;--> statement-breakpoint
ALTER TABLE "availability" ADD COLUMN "season_id" uuid;--> statement-breakpoint
-- What belongs to an episode did not change, so nobody has to load their library again for this.
ALTER TABLE "availability" DISABLE TRIGGER USER;--> statement-breakpoint
UPDATE "availability" a SET show_id=e.show_id, season_id=e.season_id FROM episodes e WHERE e.media_id=a.media_id;--> statement-breakpoint
ALTER TABLE "availability" ENABLE TRIGGER USER;--> statement-breakpoint
CREATE INDEX "availability_playable_idx" ON "availability" USING btree ("user_id","connection_id","media_id","show_id","season_id") WHERE "availability"."state"='available';--> statement-breakpoint
CREATE FUNCTION coast_availability_parents() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.show_id := null; NEW.season_id := null;
  SELECT e.show_id,e.season_id INTO NEW.show_id,NEW.season_id FROM episodes e WHERE e.media_id=NEW.media_id;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER availability_parents BEFORE INSERT OR UPDATE OF media_id ON availability
  FOR EACH ROW EXECUTE FUNCTION coast_availability_parents();
--> statement-breakpoint
CREATE FUNCTION coast_episode_availability() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE availability SET show_id=NEW.show_id, season_id=NEW.season_id
    WHERE media_id=NEW.media_id AND (show_id,season_id) IS DISTINCT FROM (NEW.show_id,NEW.season_id);
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER episodes_availability AFTER INSERT ON episodes
  FOR EACH ROW EXECUTE FUNCTION coast_episode_availability();
--> statement-breakpoint
CREATE TRIGGER episodes_availability_update AFTER UPDATE OF media_id,show_id,season_id ON episodes FOR EACH ROW
  WHEN (OLD.media_id<>NEW.media_id OR OLD.show_id<>NEW.show_id OR OLD.season_id IS DISTINCT FROM NEW.season_id)
  EXECUTE FUNCTION coast_episode_availability();
--> statement-breakpoint
ALTER TABLE "title_makers" ADD CONSTRAINT "title_makers_snapshot_id_metadata_snapshots_id_fk" FOREIGN KEY ("snapshot_id") REFERENCES "public"."metadata_snapshots"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "title_makers" ADD CONSTRAINT "title_makers_work_id_works_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."works"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- The first name of a list, empty when it has none, and nothing without a list.
CREATE FUNCTION coast_first_maker(makers jsonb) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  select case when jsonb_typeof(makers)='array' and makers<>'[]'::jsonb then coalesce(btrim(makers->0->>'name'),'') end
$$;
--> statement-breakpoint
CREATE FUNCTION coast_snapshot_makers() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE of_studios text := coast_first_maker(NEW.raw#>'{facts,studios}'); of_networks text := coast_first_maker(NEW.raw#>'{facts,networks}');
BEGIN
  IF TG_OP='UPDATE' THEN DELETE FROM title_makers WHERE snapshot_id=OLD.id; END IF;
  IF of_studios IS NOT NULL OR of_networks IS NOT NULL THEN
    INSERT INTO title_makers VALUES (NEW.id,NEW.media_id,of_studios,of_networks);
  END IF;
  RETURN NULL;
END $$;
--> statement-breakpoint
INSERT INTO title_makers SELECT * FROM (SELECT id,media_id,coast_first_maker(raw#>'{facts,studios}') AS studio,coast_first_maker(raw#>'{facts,networks}') AS network
  FROM metadata_snapshots) named WHERE studio IS NOT NULL OR network IS NOT NULL;
--> statement-breakpoint
CREATE INDEX "title_makers_work_idx" ON "title_makers" USING btree ("work_id");--> statement-breakpoint
CREATE TRIGGER metadata_snapshots_makers AFTER INSERT ON metadata_snapshots
  FOR EACH ROW EXECUTE FUNCTION coast_snapshot_makers();
--> statement-breakpoint
CREATE TRIGGER metadata_snapshots_makers_update AFTER UPDATE OF media_id,raw ON metadata_snapshots FOR EACH ROW
  WHEN (OLD.media_id<>NEW.media_id OR OLD.raw#>'{facts,studios}' IS DISTINCT FROM NEW.raw#>'{facts,studios}'
    OR OLD.raw#>'{facts,networks}' IS DISTINCT FROM NEW.raw#>'{facts,networks}')
  EXECUTE FUNCTION coast_snapshot_makers();
--> statement-breakpoint
ANALYZE title_makers;--> statement-breakpoint
ANALYZE availability;
--> statement-breakpoint
-- The seasons another show has as well, as the second half of show_seasons tells it, without going through every season there is.
CREATE VIEW "linked_seasons" AS
  SELECT s.media_id AS season_id, l.root_id FROM show_links l
    JOIN seasons s ON s.show_id=l.part_id AND s.season_number=l.part_season
    WHERE l.state='linked' AND l.shown<>'own'
      AND NOT EXISTS (SELECT 1 FROM seasons own WHERE own.show_id=l.root_id AND own.season_number=l.season_number);
