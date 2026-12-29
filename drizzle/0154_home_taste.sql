-- Taste is one more thing a home gives a managed profile, with a switch of its own. With it Coast learns what the profile likes the way it does for
-- any account, and without it nothing is learned. Only in homes that use the new interface, and only while the owner has it too.
CREATE OR REPLACE FUNCTION coast_home_feature_allowed(subject_id uuid, feature text) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT coalesce((
    SELECT (feature IN ('screen','playback','cardLayouts','requests')
        OR feature IN ('personalisation','cardTasteScores') AND coalesce((p.policy#>>'{parts,taste}')::boolean,true)
          AND (owner.owner OR owner.settings#>>'{featurePermissions,newInterface}'='true') AND owner.settings#>>'{features,newInterface}'='true')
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
    AND (feature <> 'analyticsDashboard' OR (role IS NOT DISTINCT FROM 'admin'
      AND coalesce(a->>'libraryOnly','false') <> 'true'
      AND coalesce(s#>>'{features,analyticsDashboard}','false') = 'true'))
    AND (coalesce(a->>feature,'true')<>'false' OR feature='requests' AND a->>'libraryOnly'='true'
      AND exists(select 1 from home_profiles h join users m on m.id=h.member_id and m.password_hash is null where m.id=subject_id))
    AND NOT(coalesce(a->>'libraryOnly','false')='true' AND feature IN ('sharing','api','parties','planning','mediaModal','game','richToasts'))
    AND (feature NOT IN ('requests','personalisation','cardTasteScores') OR a->>'libraryOnly' IS DISTINCT FROM 'true' OR
      exists(select 1 from home_profiles h join users m on m.id=h.member_id and m.password_hash is null where m.id=subject_id))
    AND coalesce((s->'featurePermissions'->>feature)::boolean, CASE
      WHEN feature IN ('screen','personalisation','social','presence','playback','reader','api') THEN coalesce(c->'features'->>feature,'true')='true'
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
