-- What the owner of a home adds with Music and Reading: songs, books and comics for a managed profile. Both are off until they turn them on.
-- The age limit and the tags are about movies and shows, so they don't hold these back. A profile still only gets what the owner has too, through its own Jellyfin account.
CREATE OR REPLACE FUNCTION coast_home_feature_allowed(subject_id uuid, feature text) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT coalesce((
    SELECT (feature IN ('screen','playback','cardLayouts','requests','newInterface')
        OR feature IN ('personalisation','cardTasteScores') AND coalesce((p.policy#>>'{parts,taste}')::boolean,true)
          AND coast_feature_enabled(p.owner_id,'newInterface')
        OR feature='music' AND p.policy#>>'{parts,music}'='true' AND coast_feature_enabled(p.owner_id,'newInterface')
        OR feature IN ('book','comic','reader') AND p.policy#>>'{parts,reading}'='true' AND coast_feature_enabled(p.owner_id,'newInterface'))
      AND (feature <> 'requests' OR member.settings#>>'{featurePermissions,requests}'='true')
      AND NOT p.admin_suspended AND coast_managed_schedule_open(p.policy)
      AND (owner.settings#>>'{features,homeProfiles}')='true'
      AND coast_feature_enabled(p.owner_id,'homeProfiles') AND coast_feature_enabled(p.owner_id,feature)
    FROM home_profiles p JOIN users member ON member.id=p.member_id AND member.password_hash IS NULL
    JOIN users owner ON owner.id=p.owner_id
    WHERE p.member_id=subject_id
  ), NOT EXISTS (
    SELECT 1 FROM home_profiles p JOIN users member ON member.id=p.member_id AND member.password_hash IS NULL
    WHERE p.member_id=subject_id
  ))
$$;--> statement-breakpoint
-- A song, an album, a book or a comic on a server: the owner has it now, and the profile's own account has it too.
CREATE OR REPLACE FUNCTION coast_home_work_allowed(subject_id uuid, connection_id uuid, item_id uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT 1 FROM provider_items item JOIN works w ON w.id=item.media_id
    JOIN provider_connections child ON child.id=connection_id AND child.user_id=subject_id AND child.status='connected' AND child.instance_id=item.instance_id
    JOIN home_profiles p ON p.member_id=subject_id
    JOIN users owner ON owner.id=p.owner_id AND NOT owner.disabled AND coalesce(owner.membership_expires_at>now(),true)
    JOIN provider_connections c ON c.instance_id=item.instance_id AND c.user_id=p.owner_id AND c.status='connected' AND c.credentials IS NOT NULL
    JOIN provider_instances i ON i.id=c.instance_id AND i.enabled AND i.provider='jellyfin'
    WHERE item.id=item_id AND item.kind IN ('album','track','book','comic') AND w.category IN ('music','book','comic')
      AND coast_feature_enabled(subject_id,w.category)
      AND EXISTS (SELECT 1 FROM availability a WHERE a.user_id=p.owner_id AND a.connection_id=c.id
        AND a.provider_item_id=item.id AND a.state='available' AND a.verified_at>now()-interval '24 hours')
  )
$$;--> statement-breakpoint
-- An audiobook the profile and the owner can both hear.
CREATE OR REPLACE FUNCTION coast_home_hears(subject_id uuid, book_id uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT coast_feature_enabled(subject_id,'book') AND EXISTS (
    SELECT 1 FROM home_profiles p
    JOIN users owner ON owner.id=p.owner_id AND NOT owner.disabled AND coalesce(owner.membership_expires_at>now(),true)
    CROSS JOIN coast_managed_catalogue(subject_id) scope
    JOIN audiobook_access mine ON mine.user_id=subject_id AND mine.connection_id=scope.connection_id AND mine.audiobook_id=book_id
    JOIN provider_connections c ON c.instance_id=scope.instance_id AND c.user_id=p.owner_id AND c.status='connected' AND c.credentials IS NOT NULL
    JOIN audiobook_access theirs ON theirs.user_id=p.owner_id AND theirs.connection_id=c.id AND theirs.audiobook_id=book_id AND theirs.verified_at>now()-interval '24 hours'
    WHERE p.member_id=subject_id AND (scope.access_after IS NULL OR mine.verified_at>=scope.access_after)
  )
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION coast_home_item_allowed(subject_id uuid, connection_id uuid, item_id uuid, live_folders text[] DEFAULT NULL::text[])
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $$
  WITH profile AS MATERIALIZED (
    SELECT p.* FROM home_profiles p JOIN users m ON m.id=p.member_id AND m.password_hash IS NULL WHERE p.member_id=subject_id
  )
  SELECT NOT EXISTS (SELECT 1 FROM profile) OR EXISTS (
    SELECT 1 FROM profile p
    JOIN users owner ON owner.id=p.owner_id AND NOT owner.disabled AND coalesce(owner.membership_expires_at>now(),true)
    JOIN provider_connections child ON child.id=connection_id AND child.user_id=subject_id AND child.status='connected'
    JOIN provider_connections c ON c.instance_id=child.instance_id AND c.user_id=p.owner_id AND c.status='connected' AND c.credentials IS NOT NULL
    JOIN provider_instances i ON i.id=c.instance_id AND i.enabled AND i.provider='jellyfin'
    JOIN provider_items item ON item.id=item_id AND item.instance_id=i.id AND item.kind IN ('movie','show','season','episode')
    LEFT JOIN episodes e ON e.media_id=item.media_id
    CROSS JOIN LATERAL (
      SELECT max(coast_home_rating_age(s.certificate)) AS age
      FROM metadata_snapshots s WHERE s.media_id IN (item.media_id,e.show_id)
        AND s.region=coalesce(owner.settings->>'region','GB')
        AND (s.provider='tmdb' OR s.provider='jellyfin' AND s.instance_id=i.id)
    ) cert
    WHERE coast_feature_enabled(subject_id,'screen')
      AND EXISTS (SELECT 1 FROM availability a WHERE a.user_id=p.owner_id AND a.connection_id=c.id
        AND a.provider_item_id=item.id AND a.state='available' AND a.verified_at>now()-interval '24 hours')
      AND EXISTS (
        SELECT 1 FROM jsonb_array_elements_text(p.libraries) grant_id
        CROSS JOIN LATERAL (SELECT split_part(grant_id,':',2) AS id) folder
        CROSS JOIN LATERAL (SELECT i.settings->'screenLibraryCensus'->folder.id AS census) scan
        CROSS JOIN LATERAL (SELECT CASE
          WHEN item.snapshot#>ARRAY['screenAccess','libraries',folder.id]->>'scanId'=scan.census->>'scanId'
          THEN item.snapshot#>ARRAY['screenAccess','libraries',folder.id]
          ELSE item.snapshot#>ARRAY['screenAccess','completedLibraries',folder.id] END AS observed) membership
        WHERE split_part(grant_id,':',1)=c.id::text
          AND (live_folders IS NULL OR folder.id=ANY(live_folders))
          AND scan.census->>'serverIdentity'=i.server_identity
          AND (scan.census->>'expiresAt')::timestamptz>now()
          AND membership.observed->>'scanId'=scan.census->>'scanId'
          AND membership.observed->>'sourceType'='Library'
          AND coast_home_tags_allowed(p.policy->'jellyfin',membership.observed->'tags')
          AND (
            coalesce(greatest(cert.age,
              coast_home_rating_age(item.snapshot#>ARRAY['screenAccess','libraries',folder.id]->>'officialRating'),
              coast_home_rating_age(item.snapshot#>ARRAY['screenAccess','libraries',folder.id]->>'customRating'),
              coast_home_rating_age(item.snapshot#>ARRAY['screenAccess','completedLibraries',folder.id]->>'officialRating'),
              coast_home_rating_age(item.snapshot#>ARRAY['screenAccess','completedLibraries',folder.id]->>'customRating')
            ) <= coalesce(p.maximum_rating,100),NOT p.hide_unrated)
          )
      )
  )
  OR EXISTS (SELECT 1 FROM profile) AND coast_home_work_allowed(subject_id,connection_id,item_id)
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION coast_home_library(subject_id uuid)
 RETURNS SETOF uuid
 LANGUAGE sql
 STABLE COST 100000 ROWS 2000
AS $$
  WITH profile AS MATERIALIZED (
    SELECT p.*,coalesce(owner.settings->>'region','GB') AS region FROM home_profiles p JOIN users m ON m.id=p.member_id AND m.password_hash IS NULL
    JOIN users owner ON owner.id=p.owner_id AND NOT owner.disabled AND coalesce(owner.membership_expires_at>now(),true)
    WHERE p.member_id=subject_id AND coast_feature_enabled(subject_id,'screen')
  ), folders AS MATERIALIZED (
    SELECT scope.connection_id,scope.access_after,c.id AS owner_connection,i.id AS instance_id,granted.folder,granted.census->>'scanId' AS scan_id
    FROM profile p CROSS JOIN coast_managed_catalogue(subject_id) scope
    JOIN provider_connections c ON c.instance_id=scope.instance_id AND c.user_id=p.owner_id AND c.status='connected' AND c.credentials IS NOT NULL
    JOIN provider_instances i ON i.id=c.instance_id AND i.enabled AND i.provider='jellyfin'
    CROSS JOIN LATERAL (
      SELECT split_part(value,':',2) AS folder,i.settings->'screenLibraryCensus'->split_part(value,':',2) AS census
      FROM jsonb_array_elements_text(p.libraries) WHERE split_part(value,':',1)=c.id::text
    ) granted
    WHERE granted.census->>'serverIdentity'=i.server_identity AND (granted.census->>'expiresAt')::timestamptz>now()
  ), filed AS MATERIALIZED (
    SELECT item.media_id,f.instance_id,item.snapshot#>ARRAY['screenAccess','libraries',f.folder] AS now_filed,
      item.snapshot#>ARRAY['screenAccess','completedLibraries',f.folder] AS last_filed,f.scan_id
    FROM folders f JOIN availability a ON a.user_id=subject_id AND a.connection_id=f.connection_id AND a.state='available' AND coast_managed_observation(a.source,a.verified_at,f.access_after)
    JOIN provider_items item ON item.id=a.provider_item_id AND item.instance_id=f.instance_id AND item.kind IN ('movie','show','season','episode')
    WHERE EXISTS (SELECT 1 FROM availability o WHERE o.user_id=(SELECT owner_id FROM profile) AND o.connection_id=f.owner_connection
      AND o.provider_item_id=item.id AND o.state='available' AND o.verified_at>now()-interval '24 hours')
  ), observed AS MATERIALIZED (
    SELECT f.*,CASE WHEN now_filed->>'scanId'=scan_id THEN now_filed ELSE last_filed END AS place,e.show_id
    FROM filed f JOIN works w ON w.id=f.media_id AND w.kind NOT IN ('show','season') LEFT JOIN episodes e ON e.media_id=f.media_id
  ), allowed AS MATERIALIZED (
    SELECT DISTINCT o.media_id FROM observed o CROSS JOIN profile p
    WHERE o.place->>'scanId'=o.scan_id AND o.place->>'sourceType'='Library' AND coast_home_tags_allowed(p.policy->'jellyfin',o.place->'tags')
      AND coalesce(greatest((SELECT max(coast_home_rating_age(s.certificate)) FROM metadata_snapshots s WHERE s.media_id IN (o.media_id,o.show_id) AND s.region=p.region
        AND (s.provider='tmdb' OR s.provider='jellyfin' AND s.instance_id=o.instance_id)),
        coast_home_rating_age(o.now_filed->>'officialRating'),coast_home_rating_age(o.now_filed->>'customRating'),
        coast_home_rating_age(o.last_filed->>'officialRating'),coast_home_rating_age(o.last_filed->>'customRating'))<=coalesce(p.maximum_rating,100),NOT p.hide_unrated)
  ), given AS MATERIALIZED (
    -- Music and reading: each only where its switch is on. An album or an artist is there with a song, a book also with its audiobook.
    SELECT DISTINCT a.media_id FROM home_profiles p JOIN users m ON m.id=p.member_id AND m.password_hash IS NULL
    JOIN users owner ON owner.id=p.owner_id AND NOT owner.disabled AND coalesce(owner.membership_expires_at>now(),true)
    CROSS JOIN (SELECT coast_feature_enabled(subject_id,'music') AS music,coast_feature_enabled(subject_id,'book') AS book,coast_feature_enabled(subject_id,'comic') AS comic OFFSET 0) gate
    CROSS JOIN coast_managed_catalogue(subject_id) scope
    JOIN provider_connections c ON c.instance_id=scope.instance_id AND c.user_id=p.owner_id AND c.status='connected' AND c.credentials IS NOT NULL
    JOIN availability a ON a.user_id=subject_id AND a.connection_id=scope.connection_id AND a.state='available' AND coast_managed_observation(a.source,a.verified_at,scope.access_after)
    JOIN provider_items item ON item.id=a.provider_item_id AND item.instance_id=scope.instance_id AND item.kind IN ('album','track','book','comic')
    JOIN works w ON w.id=a.media_id
    WHERE p.member_id=subject_id AND CASE w.category WHEN 'music' THEN gate.music WHEN 'book' THEN gate.book WHEN 'comic' THEN gate.comic ELSE false END
      AND EXISTS (SELECT 1 FROM availability o WHERE o.user_id=p.owner_id AND o.connection_id=c.id AND o.provider_item_id=item.id AND o.state='available' AND o.verified_at>now()-interval '24 hours')
  )
  SELECT media_id FROM allowed
  UNION SELECT e.show_id FROM allowed a JOIN episodes e ON e.media_id=a.media_id
  UNION SELECT s.media_id FROM allowed a JOIN episodes e ON e.media_id=a.media_id JOIN seasons s ON s.show_id=e.show_id AND s.season_number=e.season_number
  UNION SELECT media_id FROM given
  UNION SELECT r.parent_id FROM given g JOIN media_relationships r ON r.child_id=g.media_id AND r.kind='contains' JOIN works w ON w.id=r.parent_id AND w.kind='album'
  UNION SELECT credit.artist_id FROM given g JOIN music_credits credit ON credit.work_id=g.media_id WHERE credit.artist_id IS NOT NULL
  UNION SELECT b.work_id FROM audiobook_access x JOIN audiobooks b ON b.id=x.audiobook_id WHERE x.user_id=subject_id AND b.work_id IS NOT NULL AND coast_home_hears(subject_id,b.id)
$$;--> statement-breakpoint
-- The same for one of them: an album or an artist by a song of theirs, a book by its audiobook.
CREATE OR REPLACE FUNCTION coast_home_given(subject_id uuid, target_id uuid) RETURNS boolean LANGUAGE sql STABLE COST 5000 AS $$
  SELECT CASE (SELECT kind::text FROM works WHERE id=target_id)
    WHEN 'album' THEN EXISTS (SELECT 1 FROM media_relationships r JOIN availability a ON a.media_id=r.child_id AND a.user_id=subject_id AND a.state='available'
      WHERE r.parent_id=target_id AND r.kind='contains' AND coast_managed_work_visible(subject_id,r.child_id))
    WHEN 'artist' THEN EXISTS (SELECT 1 FROM music_credits credit JOIN availability a ON a.media_id=credit.work_id AND a.user_id=subject_id AND a.state='available'
      WHERE credit.artist_id=target_id AND coast_managed_work_visible(subject_id,credit.work_id))
    WHEN 'book' THEN EXISTS (SELECT 1 FROM audiobooks b WHERE b.work_id=target_id AND coast_home_hears(subject_id,b.id))
    ELSE false END
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION coast_home_shows(subject_id uuid, limits jsonb, target_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE COST 5000
AS $$
  SELECT CASE WHEN EXISTS (SELECT 1 FROM media WHERE id=target_id AND kind='collection') THEN EXISTS (
      SELECT 1 FROM media_relationships r WHERE r.parent_id=target_id AND r.kind IN ('collection','franchise')
        AND (coast_managed_work_visible(subject_id,r.child_id) OR coast_home_within(limits,r.child_id)))
    ELSE coast_managed_work_visible(subject_id,target_id) OR coast_home_within(limits,target_id) OR coast_home_given(subject_id,target_id) END
$$;
