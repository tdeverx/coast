-- Shows that tell a new story every season were kept as seasons of one show, each with the TMDB title it really is.
-- They become what TMDB has: shows of their own, linked as seasons of the first. The ID of such a season stays with the
-- show it turns into, and with it every rating, list, request and note about it. Episodes, files and history don't move.
DO $$
DECLARE
  story record;
  own_season uuid;
BEGIN
  CREATE TEMP TABLE stories ON COMMIT DROP AS
    SELECT s.media_id AS id, s.show_id AS root, s.season_number AS number, x.external_id AS tmdb,
      (SELECT t.external_id FROM external_ids t WHERE t.media_id=s.media_id AND t.provider='trakt:anthology' AND t.media_kind='season' ORDER BY t.id LIMIT 1) AS trakt,
      row_number() OVER (PARTITION BY s.show_id ORDER BY s.season_number)=1 AS first
    FROM external_ids x JOIN seasons s ON s.media_id=x.media_id
    WHERE x.provider='tmdb:anthology' AND x.media_kind='season' AND s.season_number>0;

  -- The first one stays the show itself. The others take their identities along.
  DELETE FROM external_ids x USING stories o WHERE NOT o.first AND x.media_id=o.root AND x.media_kind='show'
    AND (x.provider='tmdb' AND x.external_id=o.tmdb OR x.provider='trakt' AND x.external_id=o.trakt);
  DELETE FROM external_ids WHERE provider IN ('tmdb:anthology','trakt:anthology');
  INSERT INTO external_ids(media_id,provider,external_id,media_kind)
    SELECT o.root,'trakt',o.trakt,'show' FROM stories o WHERE o.first AND o.trakt IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM external_ids has WHERE has.media_id=o.root AND has.provider='trakt' AND has.media_kind='show')
    ON CONFLICT DO NOTHING;

  FOR story IN SELECT * FROM stories WHERE NOT first ORDER BY root,number LOOP
    own_season := gen_random_uuid();
    INSERT INTO media(id,kind,title,original_title,overview,poster_path,backdrop_path,release_date,year,runtime_minutes,genres,catalogue_excluded)
      SELECT own_season,'season','Season 1',null,overview,poster_path,backdrop_path,release_date,year,runtime_minutes,genres,catalogue_excluded FROM media WHERE id=story.id;
    DELETE FROM metadata_snapshots WHERE media_id=own_season;
    UPDATE metadata_snapshots SET media_id=own_season WHERE media_id=story.id;
    UPDATE external_ids SET media_id=own_season WHERE media_id=story.id AND media_kind='season';
    UPDATE media SET kind='show',backdrop_path=coalesce(backdrop_path,(SELECT backdrop_path FROM media WHERE id=story.root)) WHERE id=story.id;
    INSERT INTO shows(media_id) VALUES(story.id);
    INSERT INTO seasons(media_id,show_id,season_number) VALUES(own_season,story.id,1);
    UPDATE episodes SET show_id=story.id,season_id=own_season,season_number=1 WHERE season_id=story.id OR show_id=story.root AND season_number=story.number;
    DELETE FROM seasons WHERE media_id=story.id;
    INSERT INTO external_ids(media_id,provider,external_id,media_kind)
      SELECT story.id,provider,id,'show' FROM (VALUES('tmdb',story.tmdb),('trakt',story.trakt)) own(provider,id) WHERE id IS NOT NULL
      ON CONFLICT DO NOTHING;
    -- What each person has seen of the show is what they had seen of its only season.
    INSERT INTO tracking_state(user_id,media_id,watched,completed_episodes,total_episodes,last_watched_at)
      SELECT user_id,own_season,watched,completed_episodes,total_episodes,last_watched_at FROM tracking_state WHERE media_id=story.id;
    -- Jellyfin has it as a season, and perhaps as a show too.
    UPDATE availability a SET media_id=own_season FROM provider_items p WHERE p.id=a.provider_item_id AND p.media_id=story.id AND p.kind='season';
    UPDATE provider_items SET media_id=own_season WHERE media_id=story.id AND kind='season';
    UPDATE availability a SET media_id=story.id FROM provider_items p WHERE p.id=a.provider_item_id AND p.media_id=story.root AND p.kind='show' AND p.snapshot->'externalIds'->>'tmdb'=story.tmdb;
    UPDATE provider_items SET media_id=story.id WHERE media_id=story.root AND kind='show' AND snapshot->'externalIds'->>'tmdb'=story.tmdb;
    -- Seerr always counted it as season 1 of its own show.
    UPDATE media_requests SET seasons=ARRAY[1] WHERE media_id=story.id;
    INSERT INTO show_links(root_id,season_number,part_id,part_season,state,made_by,reason)
      VALUES(story.root,story.number,story.id,1,'linked','coast','series');
  END LOOP;

  -- A second TMDB show with the same TVDB ID was once taken for the first one, and its episodes were nowhere. Each show keeps
  -- the one title its facts are from. What Jellyfin has of the other is looked at again with the next scan.
  CREATE TEMP TABLE folded ON COMMIT DROP AS
    SELECT x.id,x.media_id,x.external_id FROM external_ids x JOIN metadata_snapshots m ON m.media_id=x.media_id AND m.provider='tmdb' AND m.instance_id IS NULL
    WHERE x.provider='tmdb' AND x.media_kind='show' AND m.raw->>'externalId'<>x.external_id
      AND EXISTS (SELECT 1 FROM external_ids own WHERE own.media_id=x.media_id AND own.provider='tmdb' AND own.media_kind='show' AND own.external_id=m.raw->>'externalId');
  CREATE TEMP TABLE misplaced ON COMMIT DROP AS
    SELECT p.instance_id,p.external_id FROM provider_items p JOIN folded f ON f.media_id=p.media_id AND p.kind='show' AND p.snapshot->'externalIds'->>'tmdb'=f.external_id;
  UPDATE provider_items p SET snapshot=p.snapshot-'catalogueMatch' FROM misplaced m WHERE m.instance_id=p.instance_id
    AND (m.external_id=p.external_id OR left(p.snapshot->>'catalogueMatch',1)='[' AND (p.snapshot->>'catalogueMatch')::jsonb->>1=m.external_id);
  DELETE FROM external_ids x USING folded f WHERE x.id=f.id;
END $$;
