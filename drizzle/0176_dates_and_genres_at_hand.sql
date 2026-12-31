CREATE INDEX "media_relationships_child_idx" ON "media_relationships" USING btree ("child_id","kind","parent_id");--> statement-breakpoint
CREATE INDEX "media_release_idx" ON "media" USING btree ("release_date") WHERE "media"."release_date" is not null;--> statement-breakpoint
CREATE INDEX "metadata_snapshots_dates_idx" ON "metadata_snapshots" USING btree ("media_id") INCLUDE ("provider","updated_at","id","release_date");--> statement-breakpoint
CREATE INDEX "metadata_snapshots_genres_idx" ON "metadata_snapshots" USING btree ("media_id") INCLUDE ("provider","updated_at","id","genres") WHERE cardinality("metadata_snapshots"."genres")>0;--> statement-breakpoint
CREATE INDEX "metadata_snapshots_aired_idx" ON "metadata_snapshots" USING btree ("media_id") WHERE "metadata_snapshots"."raw"->>'firstAiredAt' is not null;--> statement-breakpoint
DROP INDEX "metadata_snapshots_media_idx";--> statement-breakpoint
-- Everything the shared list of genres and tags is made of, and nothing else.
-- By row, so a refresh that writes a title again without changing its genres does not count.
CREATE FUNCTION coast_topics_changed() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN PERFORM coast_bump_content_revision('global','topics'); RETURN NULL; END $$;
--> statement-breakpoint
CREATE TRIGGER works_topics AFTER INSERT OR DELETE OR UPDATE OF kind,category ON works FOR EACH ROW EXECUTE FUNCTION coast_topics_changed();--> statement-breakpoint
CREATE TRIGGER game_variants_topics AFTER INSERT OR DELETE OR UPDATE ON game_variants FOR EACH ROW EXECUTE FUNCTION coast_topics_changed();--> statement-breakpoint
CREATE TRIGGER metadata_overrides_topics AFTER INSERT OR DELETE OR UPDATE OF media_id,genres ON metadata_overrides FOR EACH ROW EXECUTE FUNCTION coast_topics_changed();--> statement-breakpoint
CREATE TRIGGER media_topics AFTER UPDATE OF genres ON media FOR EACH ROW WHEN (OLD.genres IS DISTINCT FROM NEW.genres) EXECUTE FUNCTION coast_topics_changed();--> statement-breakpoint
CREATE TRIGGER games_topics AFTER UPDATE OF genres ON games FOR EACH ROW WHEN (OLD.genres IS DISTINCT FROM NEW.genres) EXECUTE FUNCTION coast_topics_changed();--> statement-breakpoint
CREATE TRIGGER music_works_topics AFTER UPDATE OF genres ON music_works FOR EACH ROW WHEN (OLD.genres IS DISTINCT FROM NEW.genres) EXECUTE FUNCTION coast_topics_changed();--> statement-breakpoint
CREATE TRIGGER reading_works_topics AFTER UPDATE OF subjects,catalogue_facts ON reading_works FOR EACH ROW
  WHEN (OLD.subjects IS DISTINCT FROM NEW.subjects OR OLD.catalogue_facts->'comicVine' IS DISTINCT FROM NEW.catalogue_facts->'comicVine') EXECUTE FUNCTION coast_topics_changed();--> statement-breakpoint
CREATE TRIGGER metadata_snapshots_topics AFTER INSERT ON metadata_snapshots FOR EACH ROW WHEN (cardinality(NEW.genres)>0) EXECUTE FUNCTION coast_topics_changed();--> statement-breakpoint
CREATE TRIGGER metadata_snapshots_topics_delete AFTER DELETE ON metadata_snapshots FOR EACH ROW WHEN (cardinality(OLD.genres)>0) EXECUTE FUNCTION coast_topics_changed();--> statement-breakpoint
CREATE TRIGGER metadata_snapshots_topics_update AFTER UPDATE OF media_id,provider,genres ON metadata_snapshots FOR EACH ROW
  WHEN (OLD.media_id<>NEW.media_id OR OLD.provider<>NEW.provider OR OLD.genres IS DISTINCT FROM NEW.genres) EXECUTE FUNCTION coast_topics_changed();--> statement-breakpoint
CREATE TRIGGER work_features_topics AFTER INSERT OR DELETE ON work_features FOR EACH ROW EXECUTE FUNCTION coast_topics_changed();--> statement-breakpoint
CREATE TRIGGER work_features_topics_update AFTER UPDATE OF work_id,features ON work_features FOR EACH ROW
  WHEN (OLD.work_id<>NEW.work_id OR OLD.features->'tags' IS DISTINCT FROM NEW.features->'tags' OR OLD.features->'themes' IS DISTINCT FROM NEW.features->'themes') EXECUTE FUNCTION coast_topics_changed();--> statement-breakpoint
ANALYZE metadata_snapshots;
