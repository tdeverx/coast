-- The new interface is no longer something people are let into or choose: every account has it. Only one that is held to its libraries
-- without a home keeps the classic one, because the new interface has nothing for it yet. `/classic` shows the old one until a page loads again.
CREATE OR REPLACE FUNCTION coast_feature_enabled(subject_id uuid, feature text) RETURNS boolean LANGUAGE sql STABLE AS $$
  WITH account AS (
    SELECT coalesce((SELECT value FROM system_settings WHERE key='coast'),'{}'::jsonb) AS c,
      coalesce(u.settings,'{}'::jsonb) AS s, coalesce(u.access_defaults,'{}'::jsonb) AS a, u.role, u.owner,
      u.role='admin' AND u.access_defaults->>'libraryOnly' IS DISTINCT FROM 'true' AS admin,
      u.id is not null and not u.disabled and coalesce(u.membership_expires_at>now(),true) AS active
    FROM (SELECT subject_id AS id) requested LEFT JOIN users u ON u.id=requested.id
  ), policy AS (
    SELECT c, s, role, active, a,
      coalesce(nullif(s->'featurePermissions','null'::jsonb),'{}'::jsonb) ||
      CASE WHEN admin AND NOT owner THEN coalesce(c->'adminFeatures','{}'::jsonb) ELSE '{}'::jsonb END AS permissions
    FROM account
  ), admitted AS (
    SELECT *,
      coalesce(permissions->>'social',c#>>'{features,social}','true')='true'
        AND coalesce(s#>>'{features,social}','true')='true' AND coalesce(a->>'social','true')='true' AS social,
      coalesce(permissions->>'playback',c#>>'{features,playback}','true')='true'
        AND coalesce(s#>>'{features,playback}','true')='true' AND coalesce(a->>'playback','true')='true' AS playback,
      coalesce(permissions->>'personalisation',c#>>'{features,personalisation}','true')='true'
        AND coalesce(s#>>'{features,personalisation}','true')='true' AND coalesce(a->>'personalisation','true')='true' AS personalisation
    FROM policy
  )
  SELECT (subject_id IS NULL OR active)
    AND CASE WHEN feature='newInterface' THEN subject_id IS NOT NULL AND (a->>'libraryOnly' IS DISTINCT FROM 'true' OR
      EXISTS (SELECT 1 FROM home_profiles h JOIN users m ON m.id=h.member_id AND m.password_hash IS NULL WHERE h.member_id=subject_id)
      AND coast_home_feature_allowed(subject_id,feature))
    ELSE (feature <> 'analyticsDashboard' OR (role IS NOT DISTINCT FROM 'admin'
      AND coalesce(a->>'libraryOnly','false') <> 'true'
      AND coalesce(s#>>'{features,analyticsDashboard}','false') = 'true'))
    AND (coalesce(a->>feature,'true')<>'false' OR feature='requests' AND a->>'libraryOnly'='true'
      AND exists(select 1 from home_profiles h join users m on m.id=h.member_id and m.password_hash is null where m.id=subject_id))
    AND NOT(coalesce(a->>'libraryOnly','false')='true' AND feature IN ('sharing','api','parties','planning','mediaModal','game','richToasts','homeProfiles','browseSidebar'))
    AND (feature NOT IN ('requests','personalisation','cardTasteScores') OR a->>'libraryOnly' IS DISTINCT FROM 'true' OR
      exists(select 1 from home_profiles h join users m on m.id=h.member_id and m.password_hash is null where m.id=subject_id))
    AND coalesce((permissions->>feature)::boolean, CASE
      WHEN feature IN ('screen','personalisation','social','presence','playback','reader','api') THEN coalesce(c->'features'->>feature,'true')='true'
      WHEN feature='cardLayouts' THEN coalesce(c->'features'->>'cardLayouts','false')='true'
      WHEN feature IN ('music','game','book','comic','parties','planning','mediaModal','richToasts','cardTasteScores') THEN
        coalesce(c->>CASE feature WHEN 'music' THEN 'experimentalMusic' WHEN 'game' THEN 'experimentalGaming'
          WHEN 'book' THEN 'experimentalBooks' WHEN 'comic' THEN 'experimentalComics' WHEN 'parties' THEN 'experimentalParties' WHEN 'planning' THEN 'experimentalPlanning'
          WHEN 'richToasts' THEN 'experimentalRichToasts' WHEN 'cardTasteScores' THEN 'experimentalCardTasteScores' ELSE 'experimentalMediaModal' END,
          CASE WHEN feature IN ('planning','cardTasteScores') THEN 'true' ELSE 'false' END)='true'
      WHEN feature='requests' THEN coalesce(c->>'enableRequests','true')='true'
      WHEN feature='homeProfiles' THEN coalesce(c->>'homeProfiles','false')='true'
      WHEN feature='sharing' THEN coalesce(c->>'allowPlaybackSharing','false')='true'
        AND (subject_id IS NULL OR role='admin' OR coalesce(s->>'allowPlaybackSharing','false')='true')
      ELSE false END)
    AND coalesce((s->'features'->>feature)::boolean,
      feature NOT IN ('homeProfiles','browseSidebar','rowReflections','analyticsDashboard'))
    AND (feature NOT IN ('presence','parties') OR social)
    AND (feature<>'sharing' OR playback)
    AND (feature<>'cardTasteScores' OR personalisation)
    AND CASE WHEN a->>'libraryOnly'='true' THEN coast_home_feature_allowed(subject_id,feature) ELSE true END
    END
  FROM admitted
$$;--> statement-breakpoint
-- What was once said about it counts for nothing now, wherever it was said.
UPDATE system_settings SET value=value #- '{adminFeatures,newInterface}' WHERE key='coast' AND value#>'{adminFeatures,newInterface}' IS NOT NULL;--> statement-breakpoint
UPDATE users SET settings=settings #- '{features,newInterface}' #- '{featurePermissions,newInterface}'
  WHERE settings#>'{features,newInterface}' IS NOT NULL OR settings#>'{featurePermissions,newInterface}' IS NOT NULL;--> statement-breakpoint
UPDATE invite_presets SET features=features-'newInterface' WHERE features ? 'newInterface';--> statement-breakpoint
DELETE FROM access_exceptions WHERE "right"='newInterface';
