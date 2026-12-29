ALTER TABLE "media_requests" ADD COLUMN "home_waits" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "media_requests" ADD COLUMN "home_yes_by" uuid;--> statement-breakpoint
ALTER TABLE "media_requests" ADD CONSTRAINT "media_requests_home_yes_by_users_id_fk" FOREIGN KEY ("home_yes_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "requests_home_waits_idx" ON "media_requests" USING btree ("user_id") WHERE "media_requests"."home_waits";--> statement-breakpoint
-- What a managed profile may ask for: movies and shows outside its library, by the age limit of its home. The limits of a profile
-- are read once (`coast_home_limits`, nothing when it may not ask at all) and every title is held against them, so a long list
-- doesn't look the profile up again for each of its titles.
CREATE FUNCTION coast_home_limits(subject_id uuid) RETURNS jsonb LANGUAGE sql STABLE COST 1000 AS $$
  SELECT jsonb_build_object('subject',subject_id,'owner',p.owner_id,'age',p.maximum_rating,'region',coalesce(owner.settings->>'region','GB'),
    'movie',p.hide_unrated OR coalesce(p.policy#>'{jellyfin,BlockUnratedItems}' ? 'Movie',false),
    'show',p.hide_unrated OR coalesce(p.policy#>'{jellyfin,BlockUnratedItems}' ? 'Series',false))
  FROM home_profiles p JOIN users member ON member.id=p.member_id AND member.password_hash IS NULL
  JOIN users owner ON owner.id=p.owner_id AND NOT owner.disabled AND coalesce(owner.membership_expires_at>now(),true)
  WHERE p.member_id=subject_id AND coast_feature_enabled(subject_id,'requests') AND coast_feature_enabled(subject_id,'screen')
    -- Tags are only known of what is in the library.
    AND coalesce(jsonb_array_length(p.policy#>'{jellyfin,AllowedTags}'),0)+coalesce(jsonb_array_length(p.policy#>'{jellyfin,BlockedTags}'),0)=0
$$;--> statement-breakpoint
-- A title nobody looked up yet has no known rating, which is not the same as one that has none, so with a limit it isn't there until
-- it was looked up. Only for what `coast_managed_work_visible` said no to: what the home has but keeps from the profile stays out of sight.
CREATE FUNCTION coast_home_within(limits jsonb,target_id uuid) RETURNS boolean LANGUAGE sql STABLE COST 3000 AS $$
  SELECT CASE WHEN limits IS NULL THEN false ELSE coalesce((
    SELECT CASE WHEN rated.age IS NULL
        THEN NOT (limits->>root.kind)::boolean AND (limits->>'age' IS NULL OR EXISTS (SELECT 1 FROM metadata_snapshots s
          WHERE s.media_id=root.id AND s.provider='tmdb' AND s.region=limits->>'region' AND s.raw->>'detailLoaded'='true'))
        ELSE rated.age<=coalesce((limits->>'age')::integer,100) END
      -- What was let through can be in the owner's library a little before it is in theirs.
      AND (EXISTS (SELECT 1 FROM media_requests r WHERE r.user_id=(limits->>'subject')::uuid AND r.media_id IN (m.id,root.id) AND NOT r.home_waits AND r.state IN ('pending','approved','processing'))
        OR NOT EXISTS (
          SELECT 1 FROM availability a WHERE a.user_id=(limits->>'owner')::uuid AND a.state='available' AND a.media_id IN (
            SELECT m.id UNION ALL SELECT kept.media_id FROM episodes kept WHERE kept.show_id=m.id OR kept.season_id=m.id
          )
        ) AND (root.id=m.id OR coast_managed_work_visible((limits->>'subject')::uuid,root.id) OR NOT EXISTS (
          SELECT 1 FROM availability a JOIN episodes kept ON kept.media_id=a.media_id WHERE kept.show_id=root.id AND a.user_id=(limits->>'owner')::uuid AND a.state='available'
        )))
    FROM media m LEFT JOIN episodes e ON e.media_id=m.id LEFT JOIN seasons s ON s.media_id=m.id
    JOIN media root ON root.id=coalesce(e.show_id,s.show_id,m.id) AND NOT root.catalogue_excluded AND root.kind IN ('movie','show')
    CROSS JOIN LATERAL (
      SELECT greatest(coalesce(max(coast_home_rating_age(known.certificate)) FILTER (WHERE known.region=limits->>'region'),max(coast_home_rating_age(known.certificate))),(
        SELECT greatest(max(coast_home_rating_age(folder.value->>'officialRating')),max(coast_home_rating_age(folder.value->>'customRating')))
        FROM provider_items item CROSS JOIN LATERAL (
          SELECT value FROM jsonb_each(CASE WHEN jsonb_typeof(item.snapshot#>'{screenAccess,libraries}')='object' THEN item.snapshot#>'{screenAccess,libraries}' ELSE '{}'::jsonb END)
          UNION ALL
          SELECT value FROM jsonb_each(CASE WHEN jsonb_typeof(item.snapshot#>'{screenAccess,completedLibraries}')='object' THEN item.snapshot#>'{screenAccess,completedLibraries}' ELSE '{}'::jsonb END)
        ) folder WHERE item.media_id IN (m.id,root.id)
      )) AS age FROM metadata_snapshots known WHERE known.media_id IN (m.id,root.id)
    ) rated
    WHERE m.id=target_id AND NOT m.catalogue_excluded
  ),false) END
$$;--> statement-breakpoint
-- Everything a managed profile gets to see of movies and shows: its library, and what it may ask for. A collection is there as long
-- as something in it is.
CREATE FUNCTION coast_home_shows(subject_id uuid,limits jsonb,target_id uuid) RETURNS boolean LANGUAGE sql STABLE COST 5000 AS $$
  SELECT CASE WHEN EXISTS (SELECT 1 FROM media WHERE id=target_id AND kind='collection') THEN EXISTS (
      SELECT 1 FROM media_relationships r WHERE r.parent_id=target_id AND r.kind IN ('collection','franchise')
        AND (coast_managed_work_visible(subject_id,r.child_id) OR coast_home_within(limits,r.child_id)))
    ELSE coast_managed_work_visible(subject_id,target_id) OR coast_home_within(limits,target_id) END
$$;--> statement-breakpoint
-- The same for one title and whoever it is. Everyone who isn't a managed profile sees them all.
CREATE FUNCTION coast_home_may_see(subject_id uuid,target_id uuid) RETURNS boolean LANGUAGE sql STABLE COST 10000 AS $$
  SELECT NOT EXISTS (SELECT 1 FROM home_profiles p JOIN users m ON m.id=p.member_id AND m.password_hash IS NULL WHERE p.member_id=subject_id)
    OR coast_home_shows(subject_id,coast_home_limits(subject_id),target_id)
$$;--> statement-breakpoint
--> statement-breakpoint
-- All of a managed profile's library at once, for long lists: what `coast_managed_work_visible` says yes to, title by title.
CREATE FUNCTION coast_home_library(subject_id uuid) RETURNS SETOF uuid LANGUAGE sql STABLE COST 100000 ROWS 2000 AS $$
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
  )
  SELECT media_id FROM allowed
  UNION SELECT e.show_id FROM allowed a JOIN episodes e ON e.media_id=a.media_id
  UNION SELECT s.media_id FROM allowed a JOIN episodes e ON e.media_id=a.media_id JOIN seasons s ON s.show_id=e.show_id AND s.season_number=e.season_number
$$;--> statement-breakpoint
-- Friends of a managed profile are people of its own home and nobody else. Social itself stays off for a profile, so nothing else of it opens:
-- where friends count, these are asked beside it.
CREATE FUNCTION coast_home_social(subject_id uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM home_profiles p JOIN users member ON member.id=p.member_id AND member.password_hash IS NULL
    AND NOT member.disabled AND coalesce(member.membership_expires_at>now(),true) JOIN users owner ON owner.id=p.owner_id
    WHERE p.member_id=subject_id AND coalesce((p.policy#>>'{parts,friends}')::boolean,true) AND owner.settings#>>'{features,homeProfiles}'='true'
      AND coast_feature_enabled(p.owner_id,'homeProfiles') AND coast_feature_enabled(p.owner_id,'social'))
$$;--> statement-breakpoint
-- Whether two people may be friends because they live in the same home and at least one of them is a managed profile.
CREATE FUNCTION coast_home_friends(one_id uuid,other_id uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT one_id<>other_id AND coalesce((SELECT p.owner_id FROM home_profiles p WHERE p.member_id=one_id),one_id)=coalesce((SELECT p.owner_id FROM home_profiles p WHERE p.member_id=other_id),other_id)
    AND CASE WHEN coast_home_social(one_id) THEN coast_home_social(other_id) OR coast_feature_enabled(other_id,'social')
      ELSE coast_home_social(other_id) AND coast_feature_enabled(one_id,'social') END
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION social_visible(owner_id uuid, viewer_id uuid, section_name text, category_name text DEFAULT NULL)
RETURNS boolean LANGUAGE sql STABLE AS $$
 SELECT (category_name IS NULL OR coast_category_enabled(owner_id,category_name) AND coast_category_enabled(viewer_id,category_name))
 AND (section_name NOT IN ('presence','reactions') OR coast_feature_enabled(owner_id,CASE WHEN section_name='presence' THEN 'presence' ELSE 'social' END) AND coast_feature_enabled(viewer_id,CASE WHEN section_name='presence' THEN 'presence' ELSE 'social' END)
   OR section_name='presence' AND coast_home_friends(owner_id,viewer_id))
 AND EXISTS(SELECT 1 FROM users u WHERE u.id=owner_id AND NOT u.disabled AND
 (u.id=viewer_id OR (COALESCE(u.settings->'social'->>'audience','friends')<>'private' AND
 CASE COALESCE(u.settings->'social'->'sections'->>section_name,u.settings->'social'->>'audience','friends')
 WHEN 'public' THEN true WHEN 'private' THEN false ELSE EXISTS(SELECT 1 FROM friendships f WHERE f.state='accepted' AND f.user_a=LEAST(owner_id,viewer_id) AND f.user_b=GREATEST(owner_id,viewer_id)) END AND
 CASE COALESCE(u.settings->'social'->'categories'->>category_name,'public')
 WHEN 'public' THEN true WHEN 'private' THEN false ELSE EXISTS(SELECT 1 FROM friendships f WHERE f.state='accepted' AND f.user_a=LEAST(owner_id,viewer_id) AND f.user_b=GREATEST(owner_id,viewer_id)) END)))
$$;
