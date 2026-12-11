CREATE TABLE "game_credits" (
	"game_id" uuid NOT NULL,
	"person_imdb_id" text NOT NULL,
	"characters" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "game_credits_game_id_person_imdb_id_pk" PRIMARY KEY("game_id","person_imdb_id")
);
--> statement-breakpoint
CREATE TABLE "game_people" (
	"imdb_id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"tmdb_id" integer,
	"portrait" text,
	"match_checked_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "game_people_imdb_id" CHECK ("game_people"."imdb_id" ~ '^nm[0-9]+$')
);
--> statement-breakpoint
ALTER TABLE "game_credits" ADD CONSTRAINT "game_credits_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_credits" ADD CONSTRAINT "game_credits_person_imdb_id_game_people_imdb_id_fk" FOREIGN KEY ("person_imdb_id") REFERENCES "public"."game_people"("imdb_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "game_credits_person_idx" ON "game_credits" USING btree ("person_imdb_id","game_id");--> statement-breakpoint
CREATE INDEX "game_people_tmdb_idx" ON "game_people" USING btree ("tmdb_id");
--> statement-breakpoint
CREATE OR REPLACE FUNCTION coast_job_allowed(subject_id uuid, job_kind text, payload jsonb) RETURNS boolean LANGUAGE sql STABLE AS $$
 SELECT CASE
 WHEN job_kind IN ('jellyfin.streams','jellyfin.updates','feature.reconcile','benchmark.run') THEN true
 WHEN job_kind IN ('tmdb.recommendations','igdb.recommendations','taste.refresh') THEN coast_shared_feature_enabled('personalisation') AND (job_kind<>'igdb.recommendations' OR coast_shared_feature_enabled('game')) AND (job_kind<>'tmdb.recommendations' OR coast_shared_feature_enabled('screen'))
 WHEN job_kind='trakt.recommendations' THEN coast_feature_enabled(subject_id,'personalisation') AND coast_feature_enabled(subject_id,'screen')
 WHEN job_kind='catalogue.user-scan' THEN coast_feature_enabled(subject_id,'screen')
 WHEN job_kind='tmdb.refresh' THEN coast_shared_feature_enabled('screen')
 WHEN job_kind IN ('igdb.steam-metadata','igdb.game-credits') THEN coast_shared_feature_enabled('game')
 WHEN job_kind IN ('steam.sync','steam.achievements') THEN coast_feature_enabled(subject_id,'game')
 WHEN job_kind='jellyfin.library' OR job_kind='jellyfin.delta' AND payload->>'scope'='library' THEN coast_shared_feature_enabled('screen') OR coast_shared_feature_enabled('music') OR coast_shared_feature_enabled('book') OR coast_shared_feature_enabled('comic')
 WHEN job_kind IN ('jellyfin.sync','jellyfin.delta') THEN coast_feature_enabled(subject_id,'screen') OR coast_feature_enabled(subject_id,'music') OR coast_feature_enabled(subject_id,'book') OR coast_feature_enabled(subject_id,'comic')
 WHEN job_kind='trakt.scrobble' THEN coast_feature_enabled(subject_id,'presence') AND coast_feature_enabled(subject_id,'screen')
 WHEN job_kind LIKE '%.live' THEN coast_feature_enabled(subject_id,'presence') AND (job_kind<>'steam.live' OR coast_feature_enabled(subject_id,'game')) AND (job_kind<>'trakt.live' OR coast_feature_enabled(subject_id,'screen'))
 WHEN job_kind='trakt.checkin' AND EXISTS(SELECT 1 FROM social_checkins WHERE user_id=subject_id AND id::text=payload->>'checkinId' AND state<>'active') THEN true
 WHEN job_kind IN ('trakt.checkin','social.checkin-complete') THEN coast_feature_enabled(subject_id,'presence') AND coast_feature_enabled(subject_id,'screen')
 WHEN job_kind='planning.reminder' THEN coast_feature_enabled(subject_id,'planning')
 WHEN job_kind='webhook.deliver' THEN coast_feature_enabled(subject_id,'api')
 WHEN job_kind='seerr.request' THEN coast_feature_enabled(subject_id,'requests') AND coast_feature_enabled(subject_id,'screen')
 WHEN job_kind='seerr.sync' THEN coast_feature_enabled(subject_id,'requests')
 WHEN job_kind LIKE 'trakt.%' AND job_kind NOT IN ('trakt.scrobble','trakt.list-delete','trakt.collection-cleanup') THEN coast_feature_enabled(subject_id,'screen')
 ELSE true END
$$;
