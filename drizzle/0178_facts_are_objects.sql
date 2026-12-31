-- Until 11 December 2026 new details of a game that was here already were put behind its facts as a JSON string. PostgreSQL makes a list
-- of an object and a string, and from then on every change was put behind that list too: it only grew, and nothing found the details in it,
-- so they were fetched again and again. Going through such a list in order gives the facts as they would have been.
DO $$
DECLARE
  kept text := current_setting('work_mem');
  source text; work record; part jsonb; facts jsonb;
BEGIN
  -- A list can be many megabytes. It is read in memory, so that this takes no room on a disk that may be nearly full.
  PERFORM set_config('work_mem','512MB',true);
  FOREACH source IN ARRAY ARRAY['games','reading_works'] LOOP
    FOR work IN EXECUTE format('SELECT id FROM %I WHERE jsonb_typeof(catalogue_facts)<>''object''',source) LOOP
      facts := '{}';
      FOR part IN EXECUTE format('SELECT e.value FROM %I w CROSS JOIN LATERAL jsonb_array_elements(CASE jsonb_typeof(w.catalogue_facts)
          WHEN ''array'' THEN w.catalogue_facts ELSE jsonb_build_array(w.catalogue_facts) END) WITH ORDINALITY e(value,place) WHERE w.id=$1 ORDER BY e.place',source) USING work.id LOOP
        -- A database on its way from PostgreSQL 15 comes through here too, and that version doesn't know IS JSON.
        IF jsonb_typeof(part)='string' THEN
          BEGIN part := (part#>>'{}')::jsonb; EXCEPTION WHEN data_exception THEN CONTINUE; END;
        END IF;
        CONTINUE WHEN jsonb_typeof(part)<>'object';
        -- As in mergedIgdbFacts: without its logos, a gallery doesn't take the place of a whole one.
        IF part->'detailsIncomplete' ? 'logos' AND facts ? 'gallery' THEN part := part-'gallery'; END IF;
        -- A logo was added to what the artwork had, which could not be found in a list.
        IF jsonb_typeof(part->'artwork')='object' THEN part := part||jsonb_build_object('artwork',coalesce(facts->'artwork','{}')||(part->'artwork')); END IF;
        facts := facts||part;
      END LOOP;
      EXECUTE format('UPDATE %I SET catalogue_facts=$2 WHERE id=$1',source) USING work.id,facts;
    END LOOP;
  END LOOP;
  PERFORM set_config('work_mem',kept,true);
END $$;--> statement-breakpoint
ALTER TABLE "games" ADD CONSTRAINT "games_catalogue_facts_object" CHECK (jsonb_typeof("games"."catalogue_facts") = 'object');--> statement-breakpoint
ALTER TABLE "reading_works" ADD CONSTRAINT "reading_works_catalogue_facts_object" CHECK (jsonb_typeof("reading_works"."catalogue_facts") = 'object');
