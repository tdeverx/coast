ALTER TABLE "home_profiles" ADD COLUMN "member_id" uuid;--> statement-breakpoint
ALTER TABLE "home_profiles" ADD COLUMN "owner_profile" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "home_profiles" ADD COLUMN "pin_hash" text;--> statement-breakpoint
ALTER TABLE "home_profiles" ADD COLUMN "artwork" text;--> statement-breakpoint
ALTER TABLE "home_profiles" ADD COLUMN "libraries" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "home_profiles" ADD COLUMN "maximum_rating" integer;--> statement-breakpoint
ALTER TABLE "home_profiles" ADD COLUMN "hide_unrated" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "home_profiles" ADD COLUMN "pin_failures" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "home_profiles" ADD COLUMN "pin_retry_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "home_profiles" ADD COLUMN "claim_hash" text;--> statement-breakpoint
ALTER TABLE "home_profiles" ADD COLUMN "claim_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN "home_profile_id" uuid;--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN "home_picker" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN "home_owner_verified" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN "home_link_hash" text;--> statement-breakpoint
ALTER TABLE "home_profiles" ADD CONSTRAINT "home_profiles_member_id_users_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_home_profile_id_home_profiles_id_fk" FOREIGN KEY ("home_profile_id") REFERENCES "public"."home_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "home_profiles_member_owner_idx" ON "home_profiles" USING btree ("owner_id","member_id");--> statement-breakpoint
CREATE INDEX "home_profiles_member_idx" ON "home_profiles" USING btree ("member_id");--> statement-breakpoint
CREATE UNIQUE INDEX "home_profiles_primary_idx" ON "home_profiles" USING btree ("owner_id") WHERE "home_profiles"."owner_profile";--> statement-breakpoint
CREATE UNIQUE INDEX "home_profiles_claim_idx" ON "home_profiles" USING btree ("claim_hash") WHERE "home_profiles"."claim_hash" is not null;--> statement-breakpoint
CREATE INDEX "sessions_home_profile_idx" ON "sessions" USING btree ("home_profile_id") WHERE "sessions"."home_profile_id" is not null;
--> statement-breakpoint
CREATE FUNCTION coast_home_source_owner(subject_id uuid) RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT coalesce((SELECT p.owner_id FROM home_profiles p JOIN users u ON u.id=p.member_id
    WHERE p.member_id=subject_id AND u.password_hash IS NULL),subject_id)
$$;
--> statement-breakpoint
CREATE FUNCTION coast_home_rating_age(label text) RETURNS integer LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE upper(btrim(regexp_replace(upper(coalesce(label,'')),'^(US|GB|UK|AU|NZ|CA|DE|FR|ES|IT)[-:][[:space:]]*','')))
    WHEN '' THEN NULL WHEN 'NR' THEN NULL WHEN 'UNRATED' THEN NULL
    WHEN 'U' THEN 0 WHEN 'G' THEN 0 WHEN 'TV-G' THEN 0 WHEN 'TV-Y' THEN 0 WHEN 'ALL' THEN 0
    WHEN 'PG' THEN 7 WHEN 'TV-PG' THEN 7 WHEN 'TV-Y7' THEN 7
    WHEN '7' THEN 7 WHEN '7+' THEN 7 WHEN '12' THEN 12 WHEN '12A' THEN 12
    WHEN '13' THEN 13 WHEN '13+' THEN 13 WHEN 'PG-13' THEN 13 WHEN 'TV-14' THEN 14
    WHEN '15' THEN 15 WHEN '16' THEN 16 WHEN '16+' THEN 16 WHEN 'R' THEN 17
    WHEN '17+' THEN 17 WHEN '18' THEN 18 WHEN '18+' THEN 18 WHEN 'TV-MA' THEN 18 WHEN 'NC-17' THEN 18 WHEN 'R18' THEN 18
    ELSE 100 END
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
  UNION ALL
  SELECT c.id,c.instance_id,NULL::timestamptz FROM home_profiles p
  JOIN users m ON m.id=p.member_id AND m.password_hash IS NULL AND NOT m.disabled
  JOIN provider_connections c ON c.user_id=p.owner_id AND c.status='connected' AND c.credentials IS NOT NULL
  JOIN provider_instances i ON i.id=c.instance_id AND i.provider='jellyfin' AND i.enabled AND i.credentials IS NOT NULL
    AND i.settings ? 'managementKeyGeneration'
  WHERE p.member_id=subject_id AND coast_feature_enabled(p.owner_id,'homeProfiles')
    AND EXISTS (SELECT 1 FROM jsonb_array_elements_text(p.libraries) grant_id WHERE split_part(grant_id,':',1)=c.id::text)
$$;
--> statement-breakpoint
CREATE FUNCTION coast_home_item_allowed(subject_id uuid, connection_id uuid, item_id uuid, live_folders text[] DEFAULT NULL) RETURNS boolean LANGUAGE sql STABLE AS $$
  WITH profile AS MATERIALIZED (
    SELECT p.* FROM home_profiles p JOIN users m ON m.id=p.member_id AND m.password_hash IS NULL WHERE p.member_id=subject_id
  )
  SELECT NOT EXISTS (SELECT 1 FROM profile) OR EXISTS (
    SELECT 1 FROM profile p
    JOIN users owner ON owner.id=p.owner_id AND NOT owner.disabled AND coalesce(owner.membership_expires_at>now(),true)
    JOIN provider_connections c ON c.id=connection_id AND c.user_id=p.owner_id AND c.status='connected' AND c.credentials IS NOT NULL
    JOIN provider_instances i ON i.id=c.instance_id AND i.enabled AND i.provider='jellyfin'
    JOIN provider_items item ON item.id=item_id AND item.instance_id=i.id AND item.kind IN ('movie','show','season','episode')
    LEFT JOIN episodes e ON e.media_id=item.media_id
    CROSS JOIN LATERAL (
      SELECT max(coast_home_rating_age(s.certificate)) AS age
      FROM metadata_snapshots s WHERE s.media_id IN (item.media_id,e.show_id)
        AND s.region=coalesce(owner.settings->>'region','GB')
        AND (s.provider='tmdb' OR s.provider='jellyfin' AND s.instance_id=i.id)
    ) cert
    WHERE coast_feature_enabled(p.owner_id,'homeProfiles') AND coast_feature_enabled(p.owner_id,'screen')
      AND EXISTS (
        SELECT 1 FROM jsonb_array_elements_text(p.libraries) grant_id
        CROSS JOIN LATERAL (SELECT split_part(grant_id,':',2) AS id) folder
        CROSS JOIN LATERAL (SELECT i.settings->'screenLibraryCensus'->folder.id AS census) scan
        WHERE split_part(grant_id,':',1)=c.id::text
          AND (live_folders IS NULL OR folder.id=ANY(live_folders))
          AND scan.census->>'serverIdentity'=i.server_identity
          AND (scan.census->>'expiresAt')::timestamptz>now()
          AND (
            item.snapshot#>ARRAY['screenAccess','libraries',folder.id]->>'scanId'=scan.census->>'scanId'
            AND item.snapshot#>ARRAY['screenAccess','libraries',folder.id]->>'sourceType'='Library'
            OR item.snapshot#>ARRAY['screenAccess','completedLibraries',folder.id]->>'scanId'=scan.census->>'scanId'
            AND item.snapshot#>ARRAY['screenAccess','completedLibraries',folder.id]->>'sourceType'='Library'
          )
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
    JOIN availability a ON a.connection_id=c.connection_id AND a.user_id=coast_home_source_owner(subject_id) AND a.state='available'
    JOIN provider_items pi ON pi.id=a.provider_item_id AND pi.instance_id=c.instance_id
    WHERE a.media_id=item.id AND coast_managed_observation(a.source,a.verified_at,c.access_after)
      AND coast_home_item_allowed(subject_id,a.connection_id,a.provider_item_id)
  )
$$;
