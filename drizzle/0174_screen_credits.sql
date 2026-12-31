CREATE EXTENSION IF NOT EXISTS pg_trgm;
--> statement-breakpoint
CREATE TABLE "screen_credits" (
	"origin_id" uuid NOT NULL,
	"work_id" uuid NOT NULL,
	"person_id" bigint NOT NULL,
	"role" text NOT NULL,
	"name" text NOT NULL,
	"portrait" text,
	CONSTRAINT "screen_credits_origin_id_person_id_role_pk" PRIMARY KEY("origin_id","person_id","role")
);
--> statement-breakpoint
ALTER TABLE "screen_credits" ADD CONSTRAINT "screen_credits_work_id_works_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."works"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
-- Who a movie or show names, out of one snapshot or one set of taste features.
-- Only the parts with people in them are read, so a snapshot without any costs nothing.
-- Whoever did something else than play in it, direct it or create it is there once, as Crew.
CREATE FUNCTION coast_screen_people(own uuid, work uuid, people jsonb, crew jsonb, actors jsonb, directors jsonb)
RETURNS TABLE(origin_id uuid, work_id uuid, person_id bigint, role text, name text, portrait text)
LANGUAGE sql STABLE AS $$
  select distinct on (p.id, p.role) own, work, p.id::bigint, p.role, p.name, p.portrait from (
    select part, i, id, case when role in ('Actor','Director','Creator') then role else 'Crew' end as role, name, portrait from (
    select 1 as part, i, c->>'id' as id, coalesce(c->>'role','Actor') as role, btrim(c->>'name') as name, c->>'portrait' as portrait
      from jsonb_array_elements(case when jsonb_typeof(people)='array' then people else '[]'::jsonb end) with ordinality as listed(c,i)
    union all select 2, i, c->>'id', coalesce(c->>'role','Actor'), btrim(c->>'name'), c->>'portrait'
      from jsonb_array_elements(case when jsonb_typeof(crew)='array' then crew else '[]'::jsonb end) with ordinality as listed(c,i)
    union all select 3, i, substring(c->>'id' from 6), 'Actor', btrim(c->>'name'), null
      from jsonb_array_elements(case when jsonb_typeof(actors)='array' then actors else '[]'::jsonb end) with ordinality as listed(c,i)
      where c->>'id' like 'tmdb:%'
    union all select 4, i, substring(c->>'id' from 6), 'Director', btrim(c->>'name'), null
      from jsonb_array_elements(case when jsonb_typeof(directors)='array' then directors else '[]'::jsonb end) with ordinality as listed(c,i)
      where c->>'id' like 'tmdb:%'
  ) named) p where p.name<>'' and p.id ~ '^[1-9][0-9]{0,14}$'
    and exists (select 1 from media m where m.id=work and m.kind in ('movie','show'))
  order by p.id, p.role, (p.portrait is null), p.part, p.i
$$;
--> statement-breakpoint
CREATE FUNCTION coast_snapshot_credits() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP<>'INSERT' THEN DELETE FROM screen_credits WHERE origin_id=OLD.id; END IF;
  IF TG_OP<>'DELETE' AND NEW.provider='tmdb' THEN
    INSERT INTO screen_credits SELECT * FROM coast_screen_people(NEW.id,NEW.media_id,NEW.raw->'cast',NEW.raw#>'{facts,credits}',null,null);
  END IF;
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE FUNCTION coast_feature_credits() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP<>'INSERT' AND OLD.provider='tmdb' THEN DELETE FROM screen_credits WHERE origin_id=OLD.work_id; END IF;
  IF TG_OP<>'DELETE' AND NEW.provider='tmdb' THEN
    INSERT INTO screen_credits SELECT * FROM coast_screen_people(NEW.work_id,NEW.work_id,null,null,NEW.features->'cast',NEW.features->'directors');
  END IF;
  RETURN NULL;
END $$;
--> statement-breakpoint
INSERT INTO screen_credits SELECT c.* FROM metadata_snapshots s JOIN media m ON m.id=s.media_id AND m.kind IN ('movie','show')
  CROSS JOIN LATERAL coast_screen_people(s.id,s.media_id,s.raw->'cast',s.raw#>'{facts,credits}',null,null) c WHERE s.provider='tmdb';
--> statement-breakpoint
INSERT INTO screen_credits SELECT c.* FROM work_features f JOIN media m ON m.id=f.work_id AND m.kind IN ('movie','show')
  CROSS JOIN LATERAL coast_screen_people(f.work_id,f.work_id,null,null,f.features->'cast',f.features->'directors') c WHERE f.provider='tmdb';
--> statement-breakpoint
CREATE INDEX "screen_credits_work_idx" ON "screen_credits" USING btree ("work_id");
--> statement-breakpoint
CREATE INDEX "screen_credits_person_idx" ON "screen_credits" USING btree ("person_id");
--> statement-breakpoint
-- Finds any part of a name, and a whole one.
CREATE INDEX "screen_credits_name_idx" ON "screen_credits" USING gin (lower("name") gin_trgm_ops);
--> statement-breakpoint
CREATE TRIGGER metadata_snapshots_credits AFTER INSERT OR DELETE ON metadata_snapshots
  FOR EACH ROW EXECUTE FUNCTION coast_snapshot_credits();
--> statement-breakpoint
CREATE TRIGGER metadata_snapshots_credits_update AFTER UPDATE OF media_id,provider,raw ON metadata_snapshots FOR EACH ROW
  WHEN (OLD.media_id<>NEW.media_id OR OLD.provider<>NEW.provider OR OLD.raw->'cast' IS DISTINCT FROM NEW.raw->'cast'
    OR OLD.raw#>'{facts,credits}' IS DISTINCT FROM NEW.raw#>'{facts,credits}')
  EXECUTE FUNCTION coast_snapshot_credits();
--> statement-breakpoint
CREATE TRIGGER work_features_credits AFTER INSERT OR DELETE ON work_features
  FOR EACH ROW EXECUTE FUNCTION coast_feature_credits();
--> statement-breakpoint
CREATE TRIGGER work_features_credits_update AFTER UPDATE OF work_id,provider,features ON work_features FOR EACH ROW
  WHEN (OLD.work_id<>NEW.work_id OR OLD.provider<>NEW.provider OR OLD.features->'cast' IS DISTINCT FROM NEW.features->'cast'
    OR OLD.features->'directors' IS DISTINCT FROM NEW.features->'directors')
  EXECUTE FUNCTION coast_feature_credits();
--> statement-breakpoint
ANALYZE screen_credits;
