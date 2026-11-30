CREATE TABLE "analytics_coverage" (
	"user_id" uuid NOT NULL,
	"work_id" uuid NOT NULL,
	"day" date NOT NULL,
	"viewing_id" uuid NOT NULL,
	"duration_seconds" integer NOT NULL,
	"intervals" "int4multirange" NOT NULL,
	CONSTRAINT "analytics_coverage_user_id_work_id_day_viewing_id_pk" PRIMARY KEY("user_id","work_id","day","viewing_id")
);
--> statement-breakpoint
CREATE TABLE "analytics_daily" (
	"day" date NOT NULL,
	"user_id" uuid,
	"owner_id" uuid,
	"share_id" uuid,
	"work_id" uuid,
	"actor_key" text NOT NULL,
	"subject_key" text NOT NULL,
	"kind" text NOT NULL,
	"surface" text NOT NULL,
	"shelf" text NOT NULL,
	"evidence" text NOT NULL,
	"occurrences" integer NOT NULL,
	CONSTRAINT "analytics_daily_day_actor_key_subject_key_kind_surface_shelf_evidence_pk" PRIMARY KEY("day","actor_key","subject_key","kind","surface","shelf","evidence")
);
--> statement-breakpoint
CREATE TABLE "analytics_events" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid,
	"owner_id" uuid,
	"share_id" uuid,
	"guest_id" uuid,
	"kind" text NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"work_id" uuid,
	"media_key" text,
	"session_id" uuid,
	"viewing_id" uuid,
	"journey_id" uuid,
	"parent_id" uuid,
	"surface" text,
	"shelf" text,
	"position" integer,
	"query" text,
	"result_count" integer,
	"result_state" text,
	"reason" text,
	"processed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "analytics_periods" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "analytics_request_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"request_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"media_id" uuid NOT NULL,
	"period_id" uuid NOT NULL,
	"observed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"state" text NOT NULL,
	"initial" boolean NOT NULL,
	"is_playable" boolean NOT NULL,
	"is_4k" boolean NOT NULL,
	"seasons" integer[] NOT NULL,
	"eligible_episode_ids" uuid[] NOT NULL,
	"playable_episode_ids" uuid[] NOT NULL
);
--> statement-breakpoint
ALTER TABLE "analytics_coverage" ADD CONSTRAINT "analytics_coverage_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analytics_coverage" ADD CONSTRAINT "analytics_coverage_work_id_works_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."works"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analytics_daily" ADD CONSTRAINT "analytics_daily_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analytics_daily" ADD CONSTRAINT "analytics_daily_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analytics_daily" ADD CONSTRAINT "analytics_daily_work_id_works_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."works"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analytics_events" ADD CONSTRAINT "analytics_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analytics_events" ADD CONSTRAINT "analytics_events_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analytics_events" ADD CONSTRAINT "analytics_events_work_id_works_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."works"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analytics_request_history" ADD CONSTRAINT "analytics_request_history_request_id_media_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."media_requests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analytics_request_history" ADD CONSTRAINT "analytics_request_history_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analytics_request_history" ADD CONSTRAINT "analytics_request_history_media_id_works_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."works"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analytics_request_history" ADD CONSTRAINT "analytics_request_history_period_id_analytics_periods_id_fk" FOREIGN KEY ("period_id") REFERENCES "public"."analytics_periods"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "analytics_coverage_work_idx" ON "analytics_coverage" USING btree ("work_id","day");--> statement-breakpoint
CREATE INDEX "analytics_daily_actor_day_idx" ON "analytics_daily" USING btree ("user_id","day");--> statement-breakpoint
CREATE INDEX "analytics_daily_work_day_idx" ON "analytics_daily" USING btree ("work_id","day");--> statement-breakpoint
CREATE INDEX "analytics_events_actor_work_idx" ON "analytics_events" USING btree ("user_id","work_id","occurred_at");--> statement-breakpoint
CREATE INDEX "analytics_events_retention_idx" ON "analytics_events" USING btree ("occurred_at");--> statement-breakpoint
CREATE INDEX "analytics_events_projection_idx" ON "analytics_events" USING btree ("received_at","id") WHERE "analytics_events"."processed_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "analytics_one_active_period" ON "analytics_periods" USING btree ((true)) WHERE "analytics_periods"."ended_at" is null;--> statement-breakpoint
CREATE INDEX "analytics_request_timeline_idx" ON "analytics_request_history" USING btree ("request_id","observed_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "analytics_request_cohort_idx" ON "analytics_request_history" USING btree ("observed_at","user_id");
--> statement-breakpoint
INSERT INTO system_settings(key,value) VALUES ('analytics','{"enabled":false,"retentionDays":90}'::jsonb)
ON CONFLICT (key) DO NOTHING;
--> statement-breakpoint
-- All request writers go through this snapshot, including imports, remaps and cancellations.
-- A first observation already playable is left-censored, not a dated fulfillment.
CREATE FUNCTION coast_observe_request(r media_requests) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  period uuid;
  previous analytics_request_history;
  eligible uuid[] := '{}';
  playable uuid[] := '{}';
  ready boolean;
  target_connection uuid;
  target_kind text;
BEGIN
  SELECT id INTO period FROM analytics_periods WHERE ended_at IS NULL FOR SHARE;
  IF period IS NULL THEN RETURN; END IF;
  SELECT kind INTO target_kind FROM media WHERE id = r.media_id;
  SELECT a.connection_id INTO target_connection FROM availability a JOIN provider_connections c ON c.id=a.connection_id
    JOIN provider_instances i ON i.id=c.instance_id AND i.enabled
    JOIN users u ON u.id=r.user_id AND NOT u.disabled AND coalesce(u.membership_expires_at>now(),true)
    WHERE a.id=r.playback_verified_source_id AND a.user_id=r.user_id AND a.state='available'
    AND (a.media_id=r.media_id OR EXISTS(SELECT 1 FROM episodes e WHERE e.media_id=a.media_id
      AND (e.show_id=r.media_id OR e.season_id=r.media_id) AND e.season_number>0 AND NOT e.is_special
      AND (cardinality(r.seasons)=0 OR e.season_number=ANY(r.seasons))))
    AND a.source->>'coastPlaybackState' IS DISTINCT FROM 'pending' AND c.status='connected'
    AND coast_home_item_allowed(r.user_id,a.connection_id,a.provider_item_id);
  IF target_kind IN ('show','season') THEN
    WITH candidates AS (
      SELECT e.media_id FROM (
        SELECT media_id,season_number,is_special FROM episodes WHERE target_kind='show' AND show_id=r.media_id
        UNION ALL SELECT media_id,season_number,is_special FROM episodes WHERE target_kind='season' AND season_id=r.media_id
      ) e JOIN media m ON m.id=e.media_id
      WHERE e.season_number > 0 AND NOT e.is_special AND NOT m.catalogue_excluded
        AND (cardinality(r.seasons)=0 OR e.season_number=ANY(r.seasons))
        AND (m.release_date <= current_date OR EXISTS (SELECT 1 FROM availability a
          WHERE a.user_id=r.user_id AND a.media_id=e.media_id AND a.state='available'))
    ) SELECT coalesce(array_agg(c.media_id ORDER BY c.media_id),'{}'),
        coalesce(array_agg(c.media_id ORDER BY c.media_id) FILTER (WHERE EXISTS
          (SELECT 1 FROM availability a WHERE a.user_id=r.user_id AND a.media_id=c.media_id AND a.connection_id=target_connection
             AND a.state='available' AND coast_home_item_allowed(r.user_id,a.connection_id,a.provider_item_id)
             AND (a.id=r.playback_verified_source_id OR a.source->>'coastPlaybackState'='ready')
             AND (NOT r.is_4k OR a.id=r.playback_verified_source_id OR a.width>=3800 OR a.height>=2100))),'{}')
      INTO eligible,playable FROM candidates c;
  END IF;
  ready := r.state='available' AND target_connection IS NOT NULL
    AND (target_kind='movie' OR cardinality(playable)>0);
  SELECT * INTO previous FROM analytics_request_history WHERE request_id=r.id AND period_id=period
    AND user_id=r.user_id AND media_id=r.media_id AND is_4k=r.is_4k AND seasons @> r.seasons AND seasons <@ r.seasons
    ORDER BY observed_at DESC,id DESC LIMIT 1;
  IF previous.id IS NULL OR (previous.state,previous.media_id,previous.is_playable,previous.seasons,previous.is_4k,previous.eligible_episode_ids,previous.playable_episode_ids)
    IS DISTINCT FROM (r.state,r.media_id,ready,r.seasons,r.is_4k,eligible,playable) THEN
    INSERT INTO analytics_request_history(request_id,user_id,media_id,period_id,observed_at,state,initial,is_playable,is_4k,seasons,eligible_episode_ids,playable_episode_ids)
      VALUES(r.id,r.user_id,r.media_id,period,clock_timestamp(),r.state,previous.id IS NULL,ready,r.is_4k,r.seasons,eligible,playable);
  END IF;
END $$;
--> statement-breakpoint
CREATE FUNCTION coast_record_request_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN PERFORM coast_observe_request(NEW); RETURN NEW; END $$;
--> statement-breakpoint
CREATE TRIGGER analytics_request_insert AFTER INSERT ON media_requests FOR EACH ROW EXECUTE FUNCTION coast_record_request_change();
--> statement-breakpoint
CREATE TRIGGER analytics_request_change AFTER UPDATE OF state,user_id,playback_verified_source_id,media_id,seasons,is_4k ON media_requests
 FOR EACH ROW WHEN ((OLD.state,OLD.user_id,OLD.playback_verified_source_id,OLD.media_id,OLD.seasons,OLD.is_4k)
 IS DISTINCT FROM (NEW.state,NEW.user_id,NEW.playback_verified_source_id,NEW.media_id,NEW.seasons,NEW.is_4k))
 EXECUTE FUNCTION coast_record_request_change();
