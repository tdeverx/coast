ALTER TABLE "home_profiles" ADD COLUMN "policy" jsonb DEFAULT '{"jellyfin":{}}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "home_profiles" ADD COLUMN "admin_suspended" boolean DEFAULT false NOT NULL;

--> statement-breakpoint
CREATE FUNCTION coast_home_feature_allowed(subject_id uuid, feature text) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT coalesce((
    SELECT feature IN ('screen','playback','cardLayouts','settingsSidebar')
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
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION coast_feature_enabled(subject_id uuid, feature text) RETURNS boolean LANGUAGE sql STABLE AS $$
  WITH policy AS (
    SELECT coalesce((SELECT value FROM system_settings WHERE key='coast'),'{}'::jsonb) AS c,
      coalesce(u.settings,'{}'::jsonb) AS s, coalesce(u.access_defaults,'{}'::jsonb) AS a, u.role,
      u.id is not null and not u.disabled and coalesce(u.membership_expires_at>now(),true) AS active
    FROM (SELECT subject_id AS id) requested LEFT JOIN users u ON u.id=requested.id
  ), admitted AS (
    SELECT *,
      coalesce(s#>>'{featurePermissions,social}',c#>>'{features,social}','true')='true'
        AND coalesce(s#>>'{features,social}','true')='true' AND coalesce(a->>'social','true')='true' AS social,
      coalesce(s#>>'{featurePermissions,playback}',c#>>'{features,playback}','true')='true'
        AND coalesce(s#>>'{features,playback}','true')='true' AND coalesce(a->>'playback','true')='true' AS playback,
      coalesce(s#>>'{featurePermissions,personalisation}',c#>>'{features,personalisation}','true')='true'
        AND coalesce(s#>>'{features,personalisation}','true')='true' AND coalesce(a->>'personalisation','true')='true' AS personalisation
    FROM policy
  )
  SELECT (subject_id IS NULL OR active)
    AND coalesce(a->>feature,'true')<>'false'
    AND NOT(coalesce(a->>'libraryOnly','false')='true' AND feature IN ('sharing','requests','api','personalisation','parties','planning','mediaModal','game','cardTasteScores','richToasts'))
    AND coalesce((s->'featurePermissions'->>feature)::boolean, CASE
      WHEN feature IN ('screen','personalisation','social','presence','playback','reader','api') THEN coalesce(c->'features'->>feature,'true')='true'
      WHEN feature='settingsSidebar' THEN false
      WHEN feature='cardLayouts' THEN coalesce(c->'features'->>'cardLayouts','false')='true'
      WHEN feature IN ('music','game','book','comic','parties','planning','mediaModal','richToasts','cardTasteScores') THEN
        coalesce(c->>CASE feature WHEN 'music' THEN 'experimentalMusic' WHEN 'game' THEN 'experimentalGaming'
          WHEN 'book' THEN 'experimentalBooks' WHEN 'comic' THEN 'experimentalComics' WHEN 'parties' THEN 'experimentalParties' WHEN 'planning' THEN 'experimentalPlanning'
          WHEN 'richToasts' THEN 'experimentalRichToasts' WHEN 'cardTasteScores' THEN 'experimentalCardTasteScores' ELSE 'experimentalMediaModal' END,'false')='true'
      WHEN feature='requests' THEN coalesce(c->>'enableRequests','true')='true'
      WHEN feature='sharing' THEN coalesce(c->>'allowPlaybackSharing','false')='true'
        AND (subject_id IS NULL OR role='admin' OR coalesce(s->>'allowPlaybackSharing','false')='true')
      ELSE false END)
    AND coalesce(s->'features'->>feature,'true')='true'
    AND (feature NOT IN ('presence','parties') OR social)
    AND (feature<>'sharing' OR playback)
    AND (feature<>'cardTasteScores' OR personalisation)
    AND CASE WHEN a->>'libraryOnly'='true' THEN coast_home_feature_allowed(subject_id,feature) ELSE true END
  FROM admitted
$$;
--> statement-breakpoint
CREATE FUNCTION coast_home_tags_allowed(policy jsonb, observed jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  WITH tags AS (
    SELECT lower(value) AS name FROM jsonb_array_elements_text(
      CASE WHEN jsonb_typeof(observed)='array' THEN observed ELSE '[]'::jsonb END
    )
  )
  SELECT CASE WHEN coalesce(jsonb_array_length(policy->'AllowedTags'),0)+coalesce(jsonb_array_length(policy->'BlockedTags'),0)=0
    THEN true WHEN jsonb_typeof(observed) IS DISTINCT FROM 'array' THEN false
    ELSE (coalesce(jsonb_array_length(policy->'AllowedTags'),0)=0 OR EXISTS (
      SELECT 1 FROM jsonb_array_elements_text(policy->'AllowedTags') allow_tag JOIN tags ON lower(allow_tag)=tags.name
    )) AND NOT EXISTS (
      SELECT 1 FROM jsonb_array_elements_text(policy->'BlockedTags') block_tag JOIN tags ON lower(block_tag)=tags.name
    ) END
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION coast_home_item_allowed(subject_id uuid, connection_id uuid, item_id uuid, live_folders text[] DEFAULT NULL) RETURNS boolean LANGUAGE sql STABLE AS $$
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
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION coast_managed_catalogue(subject_id uuid) RETURNS TABLE(connection_id uuid, instance_id uuid, access_after timestamptz) LANGUAGE sql STABLE AS $$
  SELECT c.id,c.instance_id,p.access_after FROM onboarding_provisioning p
  JOIN users u ON u.id=p.user_id AND NOT u.disabled AND coalesce(u.membership_expires_at>now(),true)
  LEFT JOIN provider_connections authority ON authority.id=p.connection_id AND authority.account_generation=p.account_generation AND authority.status='connected'
  JOIN provider_instances i ON i.id=coalesce(p.authority_instance_id,authority.instance_id) AND i.enabled AND i.provider='jellyfin'
  JOIN provider_connections c ON c.instance_id=i.id AND c.user_id=u.id AND c.status='connected'
    AND replace(lower(c.external_user_id),'-','')=replace(lower(p.remote_id),'-','')
  WHERE p.user_id=subject_id AND p.state='complete' AND p.lifecycle IN ('','active')
    AND coast_managed_schedule_open(p.active_defaults)
    AND EXISTS (SELECT 1 FROM sync_checkpoints s WHERE s.connection_id=c.id AND s.kind='jellyfin-seed'
      AND s.completed_at IS NOT NULL AND s.cursor=c.account_generation::text)
$$;

--> statement-breakpoint
CREATE OR REPLACE FUNCTION coast_managed_work_visible(subject_id uuid, target_id uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
  WITH scope AS MATERIALIZED (SELECT * FROM coast_managed_catalogue(subject_id)),
  candidates AS (
    SELECT id FROM works WHERE id=target_id AND kind NOT IN ('show','season')
    UNION ALL
    SELECT e.media_id FROM episodes e WHERE e.show_id=target_id
    UNION ALL
    SELECT e.media_id FROM seasons s JOIN episodes e ON e.show_id=s.show_id AND e.season_number=s.season_number WHERE s.media_id=target_id
  )
  SELECT EXISTS (
    SELECT 1 FROM candidates item CROSS JOIN scope c
    JOIN availability a ON a.connection_id=c.connection_id AND a.user_id=subject_id AND a.state='available'
    JOIN provider_items pi ON pi.id=a.provider_item_id AND pi.instance_id=c.instance_id
    WHERE a.media_id=item.id AND coast_managed_observation(a.source,a.verified_at,c.access_after)
      AND coast_home_item_allowed(subject_id,a.connection_id,a.provider_item_id)
  )
$$;

--> statement-breakpoint
DROP FUNCTION coast_home_source_owner(uuid);
