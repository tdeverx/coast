ALTER TABLE "availability" ADD COLUMN "since" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "availability_since_idx" ON "availability" USING btree ("user_id","since") WHERE "availability"."state"='available' and "availability"."since" is not null;--> statement-breakpoint
-- What is here already stays empty, so none of it is news.
CREATE FUNCTION coast_availability_since() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP='INSERT' THEN
    IF NEW.state='available' THEN NEW.since := coalesce(NEW.since, now()); END IF;
  ELSIF NEW.state='available' AND OLD.state<>'available' THEN
    NEW.since := CASE WHEN OLD.since > now()-interval '1 day' THEN NULL ELSE now() END;
  ELSIF NEW.state<>'available' AND OLD.state='available' THEN
    NEW.since := now();
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER availability_since BEFORE INSERT OR UPDATE OF state ON availability
  FOR EACH ROW EXECUTE FUNCTION coast_availability_since();
