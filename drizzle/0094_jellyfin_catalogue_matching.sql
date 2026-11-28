CREATE TABLE "jellyfin_catalogue_issues" (
	"instance_id" uuid NOT NULL,
	"external_id" text NOT NULL,
	"title" text NOT NULL,
	"kind" text NOT NULL,
	"show_title" text,
	"tmdb_title" text,
	"season_number" integer,
	"episode_number" integer,
	"provider_ids" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"reason" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "jellyfin_catalogue_issues_instance_id_external_id_pk" PRIMARY KEY("instance_id","external_id")
);
--> statement-breakpoint
ALTER TABLE "media" ADD COLUMN "catalogue_excluded" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "jellyfin_catalogue_issues" ADD CONSTRAINT "jellyfin_catalogue_issues_instance_id_provider_instances_id_fk" FOREIGN KEY ("instance_id") REFERENCES "public"."provider_instances"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "jellyfin_catalogue_issues_recent_idx" ON "jellyfin_catalogue_issues" USING btree ("updated_at" DESC NULLS LAST,"instance_id","external_id");
--> statement-breakpoint
-- Preserve the identities and history of legacy Jellyfin items while withholding
-- catalogue membership until their next successful TMDB check.
UPDATE media m SET catalogue_excluded = true
WHERE m.kind IN ('movie', 'show', 'season', 'episode')
  AND EXISTS (
    SELECT 1 FROM provider_items p JOIN provider_instances i ON i.id = p.instance_id
    WHERE p.media_id = m.id AND i.provider = 'jellyfin'
  )
  AND NOT EXISTS (
    SELECT 1 FROM external_ids x WHERE x.media_id = m.id AND x.provider IN ('tmdb', 'tmdb:anthology')
  )
  AND NOT EXISTS (
    SELECT 1 FROM metadata_snapshots s WHERE s.media_id = m.id AND s.provider = 'tmdb'
  );
--> statement-breakpoint
INSERT INTO jellyfin_catalogue_issues
  (instance_id, external_id, title, kind, show_title, season_number, episode_number, provider_ids, reason, updated_at)
SELECT p.instance_id, p.external_id, coalesce(p.snapshot->>'title', m.title), m.kind, parent.title,
  coalesce(e.season_number, s.season_number), e.episode_number,
  coalesce(p.snapshot->'externalIds', '{}'::jsonb), 'unverified', p.last_seen_at
FROM provider_items p
JOIN provider_instances i ON i.id = p.instance_id AND i.provider = 'jellyfin'
JOIN media m ON m.id = p.media_id AND m.catalogue_excluded
LEFT JOIN episodes e ON e.media_id = m.id
LEFT JOIN seasons s ON s.media_id = m.id
LEFT JOIN media parent ON parent.id = coalesce(e.show_id, s.show_id);
--> statement-breakpoint
UPDATE availability a SET state = 'unavailable'
FROM media m
WHERE a.media_id = m.id AND m.catalogue_excluded AND a.state = 'available';
--> statement-breakpoint
UPDATE provider_items p SET snapshot = p.snapshot - 'screenAccess'
FROM media m WHERE p.media_id = m.id AND m.catalogue_excluded AND p.snapshot ? 'screenAccess';
--> statement-breakpoint
WITH parents AS (
  SELECT DISTINCT parent.id
  FROM episodes e JOIN media m ON m.id = e.media_id AND m.catalogue_excluded
  CROSS JOIN LATERAL (VALUES (e.show_id), (e.season_id)) parent(id)
  WHERE parent.id IS NOT NULL
), members AS (
  SELECT p.id AS parent_id, e.media_id
  FROM parents p
  JOIN episodes e ON (e.show_id = p.id OR e.season_id = p.id) AND NOT e.is_special AND e.season_number > 0
  JOIN media m ON m.id = e.media_id AND NOT m.catalogue_excluded
), counts AS (
  SELECT t.user_id, t.media_id, count(c.media_id)::integer AS total,
    count(c.media_id) FILTER (WHERE child.watched)::integer AS completed
  FROM tracking_state t JOIN parents p ON p.id = t.media_id
  LEFT JOIN members c ON c.parent_id = p.id
  LEFT JOIN tracking_state child ON child.user_id = t.user_id AND child.media_id = c.media_id
  GROUP BY t.user_id, t.media_id
)
UPDATE tracking_state t
SET total_episodes = c.total, completed_episodes = c.completed, watched = c.total > 0 AND c.completed = c.total
FROM counts c WHERE c.user_id = t.user_id AND c.media_id = t.media_id;
