CREATE TABLE "analytics_openings" (
	"user_id" uuid NOT NULL,
	"work_id" uuid NOT NULL,
	"day" date NOT NULL,
	"period_id" uuid NOT NULL,
	"opened_at" timestamp with time zone NOT NULL,
	"archived_observed" boolean DEFAULT false NOT NULL,
	CONSTRAINT "analytics_openings_day_user_id_work_id_period_id_pk" PRIMARY KEY("day","user_id","work_id","period_id")
);
--> statement-breakpoint
ALTER TABLE "analytics_daily" ADD COLUMN "active_seconds" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "active_seconds" integer;--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "reading_page" integer;--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "reading_fraction" real;--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "edition" text;--> statement-breakpoint
ALTER TABLE "analytics_openings" ADD CONSTRAINT "analytics_openings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analytics_openings" ADD CONSTRAINT "analytics_openings_work_id_works_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."works"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analytics_openings" ADD CONSTRAINT "analytics_openings_period_id_analytics_periods_id_fk" FOREIGN KEY ("period_id") REFERENCES "public"."analytics_periods"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "analytics_openings_work_idx" ON "analytics_openings" USING btree ("work_id","opened_at");
--> statement-breakpoint
CREATE VIEW analytics_discovery_outcomes AS
 SELECT o.user_id,o.work_id,o.day,o.opened_at,o.opened_at+interval '7 days' AS matures_at,
   o.opened_at+interval '7 days' <= least(now(),coalesce(p.ended_at,now())) AS mature,
   (o.archived_observed OR plays.observed) AS observed,plays.reported
 FROM analytics_openings o JOIN analytics_periods p ON p.id=o.period_id JOIN works w ON w.id=o.work_id
 CROSS JOIN LATERAL (
   SELECT coalesce(bool_or(f.observed),false) AS observed,coalesce(bool_or(NOT f.observed),false) AS reported
   FROM (
     SELECT o.work_id AS target
     UNION ALL SELECT e.media_id FROM episodes e WHERE w.kind='show' AND e.show_id=o.work_id
     UNION ALL SELECT e.media_id FROM episodes e WHERE w.kind='season' AND e.season_id=o.work_id
     UNION ALL SELECT r.child_id FROM media_relationships r WHERE w.kind IN ('album','collection') AND r.parent_id=o.work_id AND r.kind='contains'
     UNION ALL SELECT c.work_id FROM music_credits c WHERE w.kind='artist' AND c.artist_id=o.work_id
   ) subjects
   CROSS JOIN LATERAL (
     SELECT f.observed FROM analytics_facts f WHERE f.user_id=o.user_id AND f.work_id=subjects.target
       AND f.date_known AND f.occurred_at>=o.opened_at AND f.occurred_at<o.opened_at+interval '7 days'
       AND (f.kind='video' AND f.seconds>=120 OR f.kind IN ('listen','read','game','watch'))
     OFFSET 0
   ) f
 ) plays;

--> statement-breakpoint
ALTER TABLE "analytics_coverage" ADD COLUMN "edition" text DEFAULT '' NOT NULL;

--> statement-breakpoint
CREATE INDEX "analytics_facts_uptake_idx" ON "analytics_facts" USING btree ("user_id","work_id","occurred_at","observed") WHERE "analytics_facts"."date_known" and ("analytics_facts"."kind"='video' and "analytics_facts"."seconds">=120 or "analytics_facts"."kind" in ('listen','read','game','watch'));

--> statement-breakpoint
-- The read boundary takes effect as soon as an administrator changes retention, including
-- while accepted rows wait for their compact contribution to be projected and purged.
CREATE VIEW analytics_retained_events AS SELECT e.* FROM analytics_events e
WHERE e.occurred_at>=now()-make_interval(days=>(SELECT (value->>'retentionDays')::int FROM system_settings WHERE key='analytics'));

--> statement-breakpoint
CREATE INDEX "playback_sessions_viewing_idx" ON "playback_sessions" USING btree ("viewing_id") WHERE "playback_sessions"."viewing_id" is not null;
--> statement-breakpoint
CREATE INDEX "analytics_facts_session_retention_idx" ON "analytics_facts" USING btree ("occurred_at") WHERE "analytics_facts"."kind" in ('read','video');

--> statement-breakpoint
CREATE VIEW analytics_retained_facts AS SELECT f.* FROM analytics_facts f
WHERE f.kind NOT IN ('read','video') OR f.occurred_at>=now()-make_interval(days=>(SELECT (value->>'retentionDays')::int
  FROM system_settings WHERE key='analytics'))
  OR CASE WHEN f.kind='read' THEN EXISTS(SELECT 1 FROM reading_sessions r WHERE r.id=f.source_id)
    WHEN f.kind='video' THEN EXISTS(SELECT 1 FROM playback_sessions p WHERE p.viewing_id=f.source_id OR (p.viewing_id IS NULL AND p.id=f.source_id))
    ELSE false END;

--> statement-breakpoint
ALTER TABLE "analytics_daily" ADD COLUMN "request_id" uuid;
--> statement-breakpoint
ALTER TABLE "analytics_daily" ADD CONSTRAINT "analytics_daily_request_id_media_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."media_requests"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "analytics_daily_request_idx" ON "analytics_daily" USING btree ("request_id") WHERE "analytics_daily"."request_id" is not null;

--> statement-breakpoint
CREATE INDEX "analytics_events_parent_idx" ON "analytics_events" USING btree ("parent_id") WHERE "analytics_events"."parent_id" is not null;
--> statement-breakpoint
CREATE INDEX "analytics_events_kind_time_idx" ON "analytics_events" USING btree ("kind","occurred_at");
--> statement-breakpoint
CREATE INDEX "analytics_events_search_idx" ON "analytics_events" USING btree ("user_id","session_id","occurred_at") WHERE "analytics_events"."kind"='search';

--> statement-breakpoint
CREATE FUNCTION coast_clear_request_cohort() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN DELETE FROM analytics_daily WHERE request_id=NEW.id; RETURN NULL; END $$;
--> statement-breakpoint
CREATE TRIGGER analytics_request_rescope AFTER UPDATE OF user_id,media_id,seasons,is_4k ON media_requests FOR EACH ROW
WHEN ((OLD.user_id,OLD.media_id,OLD.seasons,OLD.is_4k) IS DISTINCT FROM (NEW.user_id,NEW.media_id,NEW.seasons,NEW.is_4k))
EXECUTE FUNCTION coast_clear_request_cohort();
