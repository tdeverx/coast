CREATE TABLE "analytics_fact_queue" (
	"user_id" uuid NOT NULL,
	"work_id" uuid NOT NULL,
	"queued_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "analytics_fact_queue_user_id_work_id_pk" PRIMARY KEY("user_id","work_id")
);
--> statement-breakpoint
CREATE TABLE "analytics_facts" (
	"kind" text NOT NULL,
	"source_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"work_id" uuid NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"date_known" boolean NOT NULL,
	"provenance" text NOT NULL,
	"observed" boolean NOT NULL,
	"seconds" integer,
	"repeated" boolean DEFAULT false NOT NULL,
	CONSTRAINT "analytics_facts_kind_source_id_pk" PRIMARY KEY("kind","source_id")
);
--> statement-breakpoint
ALTER TABLE "analytics_fact_queue" ADD CONSTRAINT "analytics_fact_queue_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analytics_fact_queue" ADD CONSTRAINT "analytics_fact_queue_work_id_works_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."works"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analytics_facts" ADD CONSTRAINT "analytics_facts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analytics_facts" ADD CONSTRAINT "analytics_facts_work_id_works_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."works"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "analytics_fact_queue_age_idx" ON "analytics_fact_queue" USING btree ("queued_at");--> statement-breakpoint
CREATE INDEX "analytics_facts_actor_idx" ON "analytics_facts" USING btree ("user_id","occurred_at","work_id");--> statement-breakpoint
CREATE INDEX "analytics_facts_work_idx" ON "analytics_facts" USING btree ("work_id","occurred_at","user_id");--> statement-breakpoint
CREATE INDEX "analytics_facts_period_idx" ON "analytics_facts" USING btree ("occurred_at");
--> statement-breakpoint
-- Statement-level invalidation keeps an imported batch out of the request path.
CREATE FUNCTION coast_analytics_invalidate() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE source_rows text; projection text; active boolean;
BEGIN
  SELECT EXISTS(SELECT 1 FROM analytics_periods WHERE ended_at IS NULL) INTO active;
  IF NOT active AND (TG_TABLE_NAME IN ('reading_sessions','playback_sessions') OR NOT EXISTS(SELECT 1 FROM analytics_periods)) THEN RETURN NULL; END IF;
  source_rows := CASE TG_OP WHEN 'UPDATE' THEN '(SELECT * FROM old_rows UNION ALL SELECT * FROM new_rows)' WHEN 'DELETE' THEN 'old_rows' ELSE 'new_rows' END;
  projection := CASE
    WHEN TG_TABLE_NAME='game_sessions' THEN 'SELECT g.user_id,g.game_id AS work_id FROM '||source_rows||' s JOIN game_playthroughs g ON g.id=s.playthrough_id'
    ELSE format('SELECT s.user_id, s.%I AS work_id FROM %s s %s', TG_ARGV[0], source_rows,
      CASE WHEN TG_TABLE_NAME IN ('reading_sessions','playback_sessions') THEN 'WHERE s.share_id IS NULL'
           WHEN TG_TABLE_NAME='tracking_events' THEN 'WHERE s.action IN (''watch'',''unwatch'',''watchlist'')' ELSE '' END)
    END;
  EXECUTE 'INSERT INTO analytics_fact_queue(user_id,work_id) SELECT DISTINCT q.user_id,q.work_id FROM ('||projection||') q JOIN users u ON u.id=q.user_id JOIN works w ON w.id=q.work_id '
    || CASE WHEN active THEN '' ELSE 'WHERE EXISTS(SELECT 1 FROM analytics_facts f WHERE (f.user_id,f.work_id)=(q.user_id,q.work_id)) ' END
    || 'ORDER BY 1,2 ON CONFLICT DO NOTHING';
  RETURN NULL;
END $$;
--> statement-breakpoint
DO $$
DECLARE entry record;
BEGIN
  FOR entry IN SELECT * FROM (VALUES ('tracking_events','media_id'), ('music_listens','track_id'),
    ('game_sessions','game_id'),('game_playthroughs','game_id'),('reading_history','work_id'),('reading_sessions','work_id'),
    ('playback_sessions','media_id')) AS sources(name,work_col) LOOP
    EXECUTE format('CREATE TRIGGER analytics_add AFTER INSERT ON %I REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION coast_analytics_invalidate(%L)',entry.name,entry.work_col);
    EXECUTE format('CREATE TRIGGER analytics_change AFTER UPDATE ON %I REFERENCING OLD TABLE AS old_rows NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION coast_analytics_invalidate(%L)',entry.name,entry.work_col);
    EXECUTE format('CREATE TRIGGER analytics_remove AFTER DELETE ON %I REFERENCING OLD TABLE AS old_rows FOR EACH STATEMENT EXECUTE FUNCTION coast_analytics_invalidate(%L)',entry.name,entry.work_col);
  END LOOP;
END $$;
