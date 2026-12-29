ALTER TABLE "audiobook_progress" ADD COLUMN "furthest_seconds" double precision DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "audiobook_progress" ADD COLUMN "heard_through" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "music_progress" ADD COLUMN "furthest_seconds" double precision DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "music_progress" ADD COLUMN "heard_through" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
-- Both players replace their seek position. Only a backwards move or a restart needs
-- to carry the old value forward. A removed progress row takes its limits with it.
CREATE FUNCTION keep_heard_place() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_TABLE_NAME = 'audiobook_progress' THEN
    NEW.furthest_seconds := greatest(OLD.furthest_seconds, OLD.seconds);
    NEW.heard_through := OLD.heard_through OR OLD.finished_at IS NOT NULL;
  ELSE
    NEW.furthest_seconds := greatest(OLD.furthest_seconds, OLD.position_seconds);
    NEW.heard_through := OLD.heard_through OR OLD.play_count > 0;
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER keep_heard_book BEFORE UPDATE OF seconds, finished_at ON audiobook_progress
  FOR EACH ROW WHEN (NEW.seconds < OLD.seconds OR (OLD.finished_at IS NOT NULL AND NEW.finished_at IS NULL))
  EXECUTE FUNCTION keep_heard_place();
--> statement-breakpoint
CREATE TRIGGER keep_heard_track BEFORE UPDATE OF position_seconds, play_count ON music_progress
  FOR EACH ROW WHEN (NEW.position_seconds < OLD.position_seconds OR (OLD.play_count > 0 AND NEW.play_count = 0))
  EXECUTE FUNCTION keep_heard_place();
