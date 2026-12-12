CREATE TABLE "tracking_hashes" (
	"user_id" uuid NOT NULL,
	"category" text NOT NULL,
	"level" text NOT NULL,
	"node" uuid NOT NULL,
	"parent" uuid,
	"digest" text,
	CONSTRAINT "tracking_hashes_user_id_category_level_node_pk" PRIMARY KEY("user_id","category","level","node")
);
--> statement-breakpoint
ALTER TABLE "metadata_snapshots" ADD COLUMN "content_hash" text;--> statement-breakpoint
ALTER TABLE "metadata_snapshots" ADD COLUMN "branch_hash" text;--> statement-breakpoint
ALTER TABLE "tracking_hashes" ADD CONSTRAINT "tracking_hashes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "tracking_hash_children" ON "tracking_hashes" USING btree ("user_id","category","level","parent");--> statement-breakpoint
CREATE INDEX "tracking_hash_leaf" ON "tracking_hashes" USING btree ("node") WHERE "tracking_hashes"."level" = 'leaf';
--> statement-breakpoint
CREATE INDEX "tracking_hash_dirty" ON "tracking_hashes" USING btree ("user_id","category") WHERE "tracking_hashes"."digest" is null;
--> statement-breakpoint
CREATE INDEX "tracking_state_media_idx" ON "tracking_state" USING btree ("media_id","user_id");
--> statement-breakpoint
-- Writers only invalidate the affected leaf. A reader holds that row until
-- publication, so a concurrent writer either precedes it or dirties it again.
CREATE FUNCTION coast_dirty_tracking(owner_id uuid, bucket text, item uuid) RETURNS void
LANGUAGE sql AS $$
  INSERT INTO tracking_hashes(user_id,category,level,node)
    SELECT owner_id,bucket,'leaf',item
    WHERE EXISTS (SELECT 1 FROM users WHERE id=owner_id)
  ON CONFLICT (user_id,category,level,node) DO UPDATE SET digest=NULL
    WHERE tracking_hashes.digest IS NOT NULL
$$;
--> statement-breakpoint
CREATE FUNCTION coast_tracking_changed() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  owner_id uuid;
  item uuid;
  bucket text;
BEGIN
  IF TG_TABLE_NAME='list_items' THEN
    IF TG_OP<>'INSERT' THEN
      SELECT user_id INTO owner_id FROM lists WHERE id=OLD.list_id;
      IF FOUND THEN PERFORM coast_dirty_tracking(owner_id,'lists',OLD.list_id); END IF;
    END IF;
    IF TG_OP<>'DELETE' AND (TG_OP='INSERT' OR NEW.list_id<>OLD.list_id) THEN
      SELECT user_id INTO owner_id FROM lists WHERE id=NEW.list_id;
      IF FOUND THEN PERFORM coast_dirty_tracking(owner_id,'lists',NEW.list_id); END IF;
    END IF;
    RETURN NULL;
  END IF;
  owner_id := coalesce(NEW.user_id,OLD.user_id);
  IF TG_TABLE_NAME='lists' THEN
    PERFORM coast_dirty_tracking(owner_id,'lists',coalesce(NEW.id,OLD.id));
    IF TG_OP='UPDATE' AND NEW.user_id<>OLD.user_id THEN
      PERFORM coast_dirty_tracking(OLD.user_id,'lists',OLD.id);
    END IF;
    RETURN NULL;
  END IF;
  item := coalesce(NEW.media_id,OLD.media_id);
  IF TG_TABLE_NAME='tracking_state' THEN
    IF (coalesce(NEW.watched,false),coalesce(NEW.play_count,0),NEW.last_watched_at)
        IS DISTINCT FROM (coalesce(OLD.watched,false),coalesce(OLD.play_count,0),OLD.last_watched_at) THEN
      PERFORM coast_dirty_tracking(owner_id,'history',item);
    END IF;
    IF coalesce(NEW.collected,false)<>coalesce(OLD.collected,false) THEN
      PERFORM coast_dirty_tracking(owner_id,'collection',item);
    END IF;
    IF (coalesce(NEW.position_seconds,0),NEW.duration_seconds)
        IS DISTINCT FROM (coalesce(OLD.position_seconds,0),OLD.duration_seconds) THEN
      PERFORM coast_dirty_tracking(owner_id,'progress',item);
    END IF;
    IF coalesce(NEW.watchlist,false)<>coalesce(OLD.watchlist,false) THEN
      PERFORM coast_dirty_tracking(owner_id,'watchlist',item);
    END IF;
    IF (coalesce(NEW.paused,false),coalesce(NEW.dropped,false))
        IS DISTINCT FROM (coalesce(OLD.paused,false),coalesce(OLD.dropped,false)) THEN
      PERFORM coast_dirty_tracking(owner_id,'trackingStatus',item);
    END IF;
    IF TG_OP='UPDATE' AND (NEW.user_id,NEW.media_id)<>(OLD.user_id,OLD.media_id) THEN
      FOREACH bucket IN ARRAY ARRAY['history','collection','progress','watchlist','trackingStatus'] LOOP
        PERFORM coast_dirty_tracking(OLD.user_id,bucket,OLD.media_id);
        PERFORM coast_dirty_tracking(NEW.user_id,bucket,NEW.media_id);
      END LOOP;
    END IF;
  ELSE
    IF TG_TABLE_NAME='tracking_events' THEN
      IF coalesce(OLD.action,'')<>'watch' AND coalesce(NEW.action,'')<>'watch' THEN RETURN NULL; END IF;
    END IF;
    PERFORM coast_dirty_tracking(owner_id,TG_ARGV[0],item);
    IF TG_OP='UPDATE' AND (NEW.user_id,NEW.media_id)<>(OLD.user_id,OLD.media_id) THEN
      PERFORM coast_dirty_tracking(OLD.user_id,TG_ARGV[0],OLD.media_id);
    END IF;
  END IF;
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER tracking_state_hash AFTER INSERT OR UPDATE OR DELETE ON tracking_state FOR EACH ROW EXECUTE FUNCTION coast_tracking_changed();
--> statement-breakpoint
CREATE TRIGGER watch_hash AFTER INSERT OR UPDATE OR DELETE ON tracking_events FOR EACH ROW EXECUTE FUNCTION coast_tracking_changed('history');
--> statement-breakpoint
CREATE TRIGGER ratings_hash AFTER INSERT OR UPDATE OR DELETE ON ratings FOR EACH ROW EXECUTE FUNCTION coast_tracking_changed('ratings');
--> statement-breakpoint
CREATE TRIGGER rewatches_hash AFTER INSERT OR UPDATE OR DELETE ON rewatches FOR EACH ROW EXECUTE FUNCTION coast_tracking_changed('rewatch');
--> statement-breakpoint
CREATE TRIGGER lists_hash AFTER INSERT OR UPDATE OR DELETE ON lists FOR EACH ROW EXECUTE FUNCTION coast_tracking_changed();
--> statement-breakpoint
CREATE TRIGGER list_items_hash AFTER INSERT OR UPDATE OR DELETE ON list_items FOR EACH ROW EXECUTE FUNCTION coast_tracking_changed();
--> statement-breakpoint
-- Initialise on first use, including pre-migration accounts. Build parents
-- bottom up. Deleted leaves invalidate their former parents as well.
CREATE FUNCTION coast_tracking_hash(owner_id uuid, bucket text) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE
  result text;
  dirty uuid[];
  affected uuid[];
  titles uuid[];
BEGIN
  SELECT digest INTO result FROM tracking_hashes
    WHERE user_id=owner_id AND category=bucket AND level='root' AND node=owner_id;
  IF result IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tracking_hashes
      WHERE user_id=owner_id AND category=bucket AND digest IS NULL) THEN RETURN result; END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('tracking-hash:'||owner_id||':'||bucket,0));
  IF result IS NULL THEN
    INSERT INTO tracking_hashes(user_id,category,level,node)
    SELECT owner_id,bucket,'leaf',id FROM (
      SELECT media_id id FROM tracking_state WHERE user_id=owner_id AND CASE bucket
        WHEN 'history' THEN watched OR play_count>0
        WHEN 'collection' THEN collected WHEN 'progress' THEN position_seconds>0
        WHEN 'trackingStatus' THEN paused OR dropped WHEN 'watchlist' THEN watchlist ELSE false END
      UNION SELECT media_id FROM tracking_events WHERE bucket='history' AND user_id=owner_id AND action='watch' AND applied
      UNION SELECT media_id FROM ratings WHERE bucket='ratings' AND user_id=owner_id
      UNION SELECT media_id FROM rewatches WHERE bucket='rewatch' AND user_id=owner_id
      UNION SELECT id FROM lists WHERE bucket='lists' AND user_id=owner_id
    ) seed ORDER BY id ON CONFLICT DO NOTHING;
  END IF;

  SELECT array_agg(node),array_agg(DISTINCT parent) FILTER (WHERE parent IS NOT NULL)
    INTO dirty,affected FROM (SELECT node,parent FROM tracking_hashes
      WHERE user_id=owner_id AND category=bucket AND level='leaf' AND digest IS NULL
      ORDER BY node FOR UPDATE) pending;

  WITH facts AS (
    SELECT t.media_id id, CASE bucket
      WHEN 'history' THEN CASE WHEN (watched OR play_count>0) AND EXISTS(
        SELECT 1 FROM media m WHERE m.id=t.media_id AND m.kind IN ('movie','episode'))
        THEN row(watched,play_count,extract(epoch FROM last_watched_at))::text END
      WHEN 'collection' THEN CASE WHEN collected THEN 'collected' END
      WHEN 'progress' THEN CASE WHEN position_seconds>0 THEN row(position_seconds,duration_seconds)::text END
      WHEN 'watchlist' THEN CASE WHEN watchlist THEN 'listed' END
      WHEN 'trackingStatus' THEN CASE WHEN paused OR dropped THEN row(paused,dropped)::text END END AS value
      FROM tracking_state t WHERE t.user_id=owner_id AND t.media_id=ANY(dirty)
      AND bucket IN ('history','collection','progress','watchlist','trackingStatus')
    UNION ALL SELECT media_id, 'play:'||row(id,extract(epoch FROM occurred_at),source,source_event_id)::text
      FROM tracking_events WHERE bucket='history' AND user_id=owner_id AND media_id=ANY(dirty)
      AND action='watch' AND applied AND merged_into IS NULL
    UNION ALL SELECT media_id,value::text FROM ratings WHERE bucket='ratings' AND user_id=owner_id AND media_id=ANY(dirty)
    UNION ALL SELECT media_id,extract(epoch FROM started_at)::text FROM rewatches
      WHERE bucket='rewatch' AND user_id=owner_id AND media_id=ANY(dirty)
    UNION ALL SELECT id,row(name,description,playlist,external_id,source_account_id,source_connection_id)::text
      FROM lists WHERE bucket='lists' AND user_id=owner_id AND id=ANY(dirty)
    UNION ALL SELECT l.id,'entry:'||row(i.position,i.media_id)::text FROM lists l JOIN list_items i ON i.list_id=l.id
      WHERE bucket='lists' AND l.user_id=owner_id AND l.id=ANY(dirty)
  ), leaves AS (
    SELECT id, md5(string_agg(md5(value),'' ORDER BY value COLLATE "C")) AS hash
      FROM facts WHERE value IS NOT NULL GROUP BY id
  )
  UPDATE tracking_hashes h SET digest=f.hash,parent=coalesce(e.season_id,f.id)
    FROM leaves f LEFT JOIN episodes e ON e.media_id=f.id
    WHERE h.user_id=owner_id AND h.category=bucket AND h.level='leaf' AND h.node=f.id;
  DELETE FROM tracking_hashes WHERE user_id=owner_id AND category=bucket AND level='leaf'
    AND digest IS NULL AND node=ANY(dirty);
  SELECT affected || array_agg(DISTINCT parent) INTO affected FROM tracking_hashes
    WHERE user_id=owner_id AND category=bucket AND level='leaf' AND node=ANY(dirty);
  SELECT array_agg(DISTINCT parent) INTO titles FROM tracking_hashes
    WHERE user_id=owner_id AND category=bucket AND level='season' AND node=ANY(affected);

  DELETE FROM tracking_hashes WHERE user_id=owner_id AND category=bucket AND level='season' AND node=ANY(affected);
  WITH branches AS (
    SELECT parent id,md5(string_agg(node::text||digest,'' ORDER BY node)) hash FROM tracking_hashes
      WHERE user_id=owner_id AND category=bucket AND level='leaf' AND parent=ANY(affected) GROUP BY parent
  )
  INSERT INTO tracking_hashes(user_id,category,level,node,parent,digest)
    SELECT owner_id,bucket,'season',b.id,coalesce(s.show_id,e.show_id,b.id),b.hash
    FROM branches b LEFT JOIN seasons s ON s.media_id=b.id LEFT JOIN episodes e ON e.media_id=b.id;

  SELECT titles || array_agg(DISTINCT parent) INTO titles FROM tracking_hashes
    WHERE user_id=owner_id AND category=bucket AND level='season' AND node=ANY(affected);
  DELETE FROM tracking_hashes WHERE user_id=owner_id AND category=bucket AND level='title' AND node=ANY(titles);
  INSERT INTO tracking_hashes(user_id,category,level,node,parent,digest)
    SELECT owner_id,bucket,'title',parent,owner_id,md5(string_agg(node::text||digest,'' ORDER BY node))
      FROM tracking_hashes WHERE user_id=owner_id AND category=bucket AND level='season'
      AND parent=ANY(titles) GROUP BY parent;
  SELECT md5(coalesce(string_agg(node::text||digest,'' ORDER BY node),'')) INTO result
    FROM tracking_hashes WHERE user_id=owner_id AND category=bucket AND level='title';
  INSERT INTO tracking_hashes(user_id,category,level,node,digest) VALUES(owner_id,bucket,'root',owner_id,result)
    ON CONFLICT (user_id,category,level,node) DO UPDATE SET digest=excluded.digest;
  RETURN result;
END $$;
--> statement-breakpoint
-- Hash provider content independently of the user, artwork fetch time and
-- maintenance clocks. Children are represented by their own ordered hashes.
CREATE FUNCTION coast_catalogue_content(payload jsonb) RETURNS text
LANGUAGE sql IMMUTABLE STRICT AS $$
  SELECT md5((payload - ARRAY['children','detailsUpdatedAt','artworkUpdatedAt','maintenanceRetryAt'])::text)
$$;
--> statement-breakpoint
CREATE FUNCTION coast_catalogue_leaf() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.provider='tmdb' AND NEW.instance_id IS NULL THEN
    NEW.content_hash := coast_catalogue_content(NEW.raw);
    IF TG_OP='INSERT' OR NEW.content_hash IS DISTINCT FROM OLD.content_hash THEN
      NEW.branch_hash := NEW.content_hash;
    END IF;
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER catalogue_leaf BEFORE INSERT OR UPDATE OF raw ON metadata_snapshots
  FOR EACH ROW EXECUTE FUNCTION coast_catalogue_leaf();
--> statement-breakpoint
-- Each batch touches each parent once. The season and series aggregate only
-- materialised snapshots in the same language and region.
-- Lock a shared parent before reading its children. Concurrent updates of
-- different episodes must not overwrite one another with an older branch.
CREATE FUNCTION coast_catalogue_rollup(affected_seasons uuid[], affected_shows uuid[]) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  IF affected_seasons IS NOT NULL THEN
    PERFORM 1 FROM metadata_snapshots WHERE media_id=ANY(affected_seasons)
      AND content_hash IS NOT NULL ORDER BY media_id,id FOR NO KEY UPDATE;
    WITH changes AS (
      SELECT p.id,coalesce(md5(p.content_hash||string_agg(c.content_hash,'' ORDER BY e.episode_number)),p.content_hash) AS hash
      FROM metadata_snapshots p LEFT JOIN episodes e ON e.season_id=p.media_id
      LEFT JOIN metadata_snapshots c ON c.media_id=e.media_id AND c.content_hash IS NOT NULL
        AND c.language=p.language AND c.region=p.region
      WHERE p.media_id=ANY(affected_seasons) AND p.content_hash IS NOT NULL GROUP BY p.id
    )
    UPDATE metadata_snapshots p SET branch_hash=c.hash FROM changes c WHERE p.id=c.id AND p.branch_hash IS DISTINCT FROM c.hash;
  END IF;
  IF affected_shows IS NOT NULL THEN
    PERFORM 1 FROM metadata_snapshots WHERE media_id=ANY(affected_shows)
      AND content_hash IS NOT NULL ORDER BY media_id,id FOR NO KEY UPDATE;
    WITH changes AS (
      SELECT p.id,coalesce(md5(p.content_hash||string_agg(c.branch_hash,'' ORDER BY s.season_number)),p.content_hash) AS hash
      FROM metadata_snapshots p LEFT JOIN seasons s ON s.show_id=p.media_id
      LEFT JOIN metadata_snapshots c ON c.media_id=s.media_id AND c.content_hash IS NOT NULL
        AND c.language=p.language AND c.region=p.region
      WHERE p.media_id=ANY(affected_shows) AND p.content_hash IS NOT NULL GROUP BY p.id
    )
    UPDATE metadata_snapshots p SET branch_hash=c.hash FROM changes c WHERE p.id=c.id AND p.branch_hash IS DISTINCT FROM c.hash;
  END IF;
END $$;
--> statement-breakpoint
CREATE FUNCTION coast_catalogue_branches() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  ids uuid[];
  affected_seasons uuid[];
  affected_shows uuid[];
BEGIN
  IF TG_OP='UPDATE' THEN
    SELECT array_agg(n.media_id) INTO ids FROM new_rows n JOIN old_rows o USING(id)
      WHERE n.content_hash IS DISTINCT FROM o.content_hash;
  ELSIF TG_OP='DELETE' THEN
    SELECT array_agg(media_id) INTO ids FROM old_rows WHERE content_hash IS NOT NULL;
  ELSE
    SELECT array_agg(media_id) INTO ids FROM new_rows WHERE content_hash IS NOT NULL;
  END IF;
  IF ids IS NULL THEN RETURN NULL; END IF;
  SELECT array_agg(DISTINCT id) INTO affected_seasons FROM (
    SELECT season_id AS id FROM episodes WHERE media_id=ANY(ids) AND season_id IS NOT NULL
    UNION ALL SELECT media_id FROM seasons WHERE media_id=ANY(ids)
  ) s;
  SELECT array_agg(DISTINCT id) INTO affected_shows FROM (
    SELECT show_id AS id FROM seasons WHERE media_id=ANY(affected_seasons)
    UNION ALL SELECT media_id FROM shows WHERE media_id=ANY(ids)
  ) s;
  PERFORM coast_catalogue_rollup(affected_seasons,affected_shows);
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER catalogue_insert AFTER INSERT ON metadata_snapshots REFERENCING NEW TABLE AS new_rows
  FOR EACH STATEMENT EXECUTE FUNCTION coast_catalogue_branches();
--> statement-breakpoint
CREATE TRIGGER catalogue_update AFTER UPDATE ON metadata_snapshots REFERENCING NEW TABLE AS new_rows OLD TABLE AS old_rows
  FOR EACH STATEMENT EXECUTE FUNCTION coast_catalogue_branches();
--> statement-breakpoint
CREATE TRIGGER catalogue_delete AFTER DELETE ON metadata_snapshots REFERENCING OLD TABLE AS old_rows
  FOR EACH STATEMENT EXECUTE FUNCTION coast_catalogue_branches();

--> statement-breakpoint
-- Reordering or moving an episode can change a branch even when the raw
-- snapshots have not been touched. Keep both old and new parents current.
CREATE FUNCTION coast_episode_hash_move() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP='UPDATE' AND (OLD.show_id,OLD.season_id,OLD.episode_number)
    IS NOT DISTINCT FROM (NEW.show_id,NEW.season_id,NEW.episode_number) THEN RETURN NULL; END IF;
  IF TG_OP='DELETE' OR (OLD.show_id,OLD.season_id) IS DISTINCT FROM (NEW.show_id,NEW.season_id) THEN
    UPDATE tracking_hashes SET digest=NULL WHERE node=OLD.media_id AND level='leaf' AND digest IS NOT NULL;
  END IF;
  PERFORM coast_catalogue_rollup(ARRAY[OLD.season_id,NEW.season_id], ARRAY[OLD.show_id,NEW.show_id]);
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER episode_hash_move AFTER UPDATE OF show_id,season_id,episode_number OR DELETE ON episodes
  FOR EACH ROW EXECUTE FUNCTION coast_episode_hash_move();
