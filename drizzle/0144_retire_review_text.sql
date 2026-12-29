-- Ratings can be removed by the title menu, the public API or a batch sync.
-- Do not revive the old words if the same person rates that title again.
CREATE FUNCTION social_unrate_reviews() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE social_words w SET body = NULL, edited_at = now()
  FROM removed_ratings r
  WHERE w.kind = 'review' AND w.body IS NOT NULL
    -- The stars belong to the shared game after grouping. Moving the edition's
    -- rating keeps the words. Removing the shared rating clears them.
    AND w.user_id = r.user_id AND coast_game_root(w.work_id) = r.media_id;
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER social_unrate_reviews AFTER DELETE ON ratings
  REFERENCING OLD TABLE AS removed_ratings
  FOR EACH STATEMENT EXECUTE FUNCTION social_unrate_reviews();
