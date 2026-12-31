-- A season TMDB doesn't have under a show can still be here: hidden, from the files of a library, or empty since TMDB made a show
-- of it. Its number counted as taken, so the show it became was put behind it. Only a season with episodes to show is the show's own.
CREATE VIEW "filled_seasons" AS
  SELECT e.show_id, e.season_number FROM episodes e JOIN media m ON m.id=e.media_id AND NOT m.catalogue_excluded;--> statement-breakpoint
CREATE OR REPLACE VIEW "show_seasons" AS
  SELECT s.show_id, s.media_id, s.season_number, s.show_id AS home_id FROM seasons s
    WHERE NOT EXISTS (SELECT 1 FROM show_links l WHERE l.root_id=s.show_id AND l.season_number=s.season_number AND l.state='linked' AND l.shown<>'own'
      AND NOT EXISTS (SELECT 1 FROM filled_seasons own WHERE own.show_id=l.root_id AND own.season_number=l.season_number))
  UNION ALL
  SELECT l.root_id, s.media_id, l.season_number, s.show_id FROM show_links l
    JOIN seasons s ON s.show_id=l.part_id AND s.season_number=l.part_season
    WHERE l.state='linked' AND l.shown<>'own'
      AND NOT EXISTS (SELECT 1 FROM filled_seasons own WHERE own.show_id=l.root_id AND own.season_number=l.season_number);--> statement-breakpoint
CREATE OR REPLACE VIEW "show_episodes" AS
  SELECT e.show_id, e.media_id, e.season_id, e.season_number, e.episode_number, e.is_special, e.runtime_minutes, e.show_id AS home_id FROM episodes e
  UNION ALL
  SELECT l.root_id, e.media_id, e.season_id, l.season_number, e.episode_number, e.is_special, e.runtime_minutes, e.show_id FROM show_links l
    JOIN episodes e ON e.show_id=l.part_id AND e.season_number=l.part_season
    WHERE l.state='linked' AND l.shown<>'own'
      AND NOT EXISTS (SELECT 1 FROM filled_seasons own WHERE own.show_id=l.root_id AND own.season_number=l.season_number);--> statement-breakpoint
CREATE OR REPLACE VIEW "linked_seasons" AS
  SELECT s.media_id AS season_id, l.root_id FROM show_links l
    JOIN seasons s ON s.show_id=l.part_id AND s.season_number=l.part_season
    WHERE l.state='linked' AND l.shown<>'own'
      AND NOT EXISTS (SELECT 1 FROM filled_seasons own WHERE own.show_id=l.root_id AND own.season_number=l.season_number);--> statement-breakpoint
-- The links that were put behind such a season move up. A number that comes from the files of a library stays, and so does one
-- an admin gave while TMDB still has the season before it: it may be kept free on purpose.
DO $$
DECLARE
  link record;
BEGIN
  FOR link IN
    WITH emptied AS (
      SELECT s.show_id AS root, s.season_number AS number,
        EXISTS (SELECT 1 FROM metadata_snapshots t WHERE t.media_id=s.show_id AND t.provider='tmdb' AND t.instance_id IS NULL AND jsonb_typeof(t.raw->'children')='array'
          AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(t.raw->'children') told WHERE told->>'seasonNumber'=s.season_number::text)) AS gone
      FROM seasons s WHERE s.season_number>0 AND s.show_id IN (SELECT root_id FROM show_links WHERE state<>'removed')
        AND NOT EXISTS (SELECT 1 FROM filled_seasons own WHERE own.show_id=s.show_id AND own.season_number=s.season_number)
        AND NOT EXISTS (SELECT 1 FROM show_links l WHERE l.root_id=s.show_id AND l.season_number=s.season_number AND l.state<>'removed')
    )
    SELECT l.*, (SELECT count(*)::int FROM emptied e WHERE e.root=l.root_id AND e.number<l.season_number
        AND e.number>(SELECT coalesce(max(own.season_number),0) FROM filled_seasons own WHERE own.show_id=l.root_id AND own.season_number<l.season_number)
        AND (e.gone OR NOT EXISTS (SELECT 1 FROM show_links a WHERE a.root_id=l.root_id AND a.state<>'removed' AND a.reason<>'series'))) AS shift
    FROM show_links l WHERE l.state<>'removed'
      AND NOT EXISTS (SELECT 1 FROM show_links a WHERE a.root_id=l.root_id AND a.state<>'removed' AND a.reason NOT IN ('series','admin'))
    ORDER BY l.root_id,l.season_number
  LOOP
    -- An admin who took this very link away meant it.
    CONTINUE WHEN link.shift=0 OR EXISTS (SELECT 1 FROM show_links o WHERE o.root_id=link.root_id AND o.season_number=link.season_number-link.shift
      AND (o.state='linked' AND link.state='linked' OR o.part_id=link.part_id AND o.part_season=link.part_season));
    UPDATE show_links SET season_number=link.season_number-link.shift,updated_at=now() WHERE id=link.id;
    CONTINUE WHEN link.state<>'linked';
    -- What Jellyfin and Trakt call it by the old number is looked at again with their next sync, and what they left out under the new one.
    UPDATE provider_items p SET snapshot=p.snapshot-'catalogueMatch' FROM provider_items show
      WHERE show.media_id=link.root_id AND show.kind='show' AND p.instance_id=show.instance_id AND p.kind IN ('season','episode')
        AND p.media_id IN (SELECT media_id FROM seasons WHERE show_id=link.part_id AND season_number=link.part_season
          UNION ALL SELECT media_id FROM episodes WHERE show_id=link.part_id AND season_number=link.part_season)
        AND left(p.snapshot->>'catalogueMatch',1)='[' AND (p.snapshot->>'catalogueMatch')::jsonb->>1=show.external_id;
    DELETE FROM external_ids x WHERE x.provider='trakt:linked' AND x.media_id IN (
      SELECT media_id FROM seasons WHERE show_id=link.part_id AND season_number=link.part_season
      UNION ALL SELECT media_id FROM episodes WHERE show_id=link.part_id AND season_number=link.part_season);
    DELETE FROM trakt_catalogue_issues i USING media m WHERE m.id=link.root_id AND i.show_title IN (m.title,m.original_title) AND i.season_number=link.season_number-link.shift;
    IF FOUND THEN DELETE FROM sync_checkpoints WHERE kind LIKE 'trakt-read-v1:%'; END IF;
  END LOOP;
  -- Files that had no place because of such a season are looked at with the next scan, not a day later.
  UPDATE jellyfin_catalogue_issues i SET resolution_hash=NULL,retry_at=NULL WHERE i.show_id IN (SELECT root_id FROM show_links WHERE state='linked');
END $$;
