ALTER TABLE "media_requests" ADD COLUMN "ready_at" timestamp with time zone;--> statement-breakpoint
-- Where analytics saw a request become available, that moment is its ready date. A first observation
-- that was already available has no known date, so those rows and all unobserved ones stay null.
UPDATE "media_requests" r SET "ready_at"=f."at" FROM (
  SELECT a."request_id",min(a."observed_at") AS "at" FROM "analytics_request_history" a
  WHERE a."state"='available'
    AND NOT EXISTS (SELECT 1 FROM "analytics_request_history" n WHERE n."request_id"=a."request_id"
      AND n."state"<>'available' AND n."observed_at">=a."observed_at")
  GROUP BY a."request_id"
  HAVING NOT bool_or(a."initial")
) f WHERE r."id"=f."request_id" AND r."state"='available';
--> statement-breakpoint
-- Every request writer passes through here, so the date cannot be forgotten by one of them.
CREATE FUNCTION coast_request_ready() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.ready_at := CASE WHEN NEW.state='available' THEN clock_timestamp() END;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER request_ready_insert BEFORE INSERT ON media_requests
 FOR EACH ROW WHEN (NEW.state='available' AND NEW.ready_at IS NULL) EXECUTE FUNCTION coast_request_ready();
--> statement-breakpoint
CREATE TRIGGER request_ready_change BEFORE UPDATE OF state ON media_requests
 FOR EACH ROW WHEN (OLD.state IS DISTINCT FROM NEW.state AND 'available' IN (OLD.state,NEW.state)) EXECUTE FUNCTION coast_request_ready();
