CREATE TABLE "social_words" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"work_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"parent_id" uuid,
	"place_id" uuid,
	"at" integer,
	"finished" boolean DEFAULT false NOT NULL,
	"body" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"edited_at" timestamp with time zone,
	CONSTRAINT "social_words_kind" CHECK ("social_words"."kind" in ('comment','review')),
	CONSTRAINT "social_words_body" CHECK (case when "social_words"."body" is null then "social_words"."kind" = 'review'
    else char_length("social_words"."body") between 1 and 2000 and btrim("social_words"."body") <> '' end),
	CONSTRAINT "social_words_at" CHECK ("social_words"."at" >= 0 and not "social_words"."finished" or "social_words"."at" is null),
	CONSTRAINT "social_words_reply" CHECK ("social_words"."parent_id" is null or "social_words"."kind" = 'comment' and "social_words"."parent_id" <> "social_words"."id"),
	CONSTRAINT "social_words_whole" CHECK (("social_words"."kind" = 'comment' and "social_words"."parent_id" is null)
    or ("social_words"."place_id" is null and "social_words"."at" is null and not "social_words"."finished"))
);
--> statement-breakpoint
ALTER TABLE "social_reactions" DROP CONSTRAINT "social_reaction_kind";--> statement-breakpoint
ALTER TABLE "social_words" ADD CONSTRAINT "social_words_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_words" ADD CONSTRAINT "social_words_work_id_works_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."works"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_words" ADD CONSTRAINT "social_words_parent_id_social_words_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."social_words"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "social_words_review_unique" ON "social_words" USING btree ("user_id","work_id") WHERE "social_words"."kind" = 'review';--> statement-breakpoint
CREATE INDEX "social_words_work_idx" ON "social_words" USING btree ("work_id","kind","created_at","id") WHERE "social_words"."parent_id" is null;--> statement-breakpoint
CREATE INDEX "social_words_user_idx" ON "social_words" USING btree ("user_id","created_at","id") WHERE "social_words"."parent_id" is null;--> statement-breakpoint
CREATE INDEX "social_words_parent_idx" ON "social_words" USING btree ("parent_id","created_at","id") WHERE "social_words"."parent_id" is not null;--> statement-breakpoint
ALTER TABLE "social_reactions" ADD CONSTRAINT "social_reaction_kind" CHECK ("social_reactions"."target_kind" in ('work','activity','word'));
--> statement-breakpoint
CREATE INDEX "social_reactions_target_idx" ON "social_reactions" USING btree ("target_kind","target_id");
--> statement-breakpoint
-- A deleted title or account can take a whole conversation with it.
CREATE FUNCTION social_clean_word_reactions() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM social_reactions
    WHERE target_kind='word' AND target_id IN (SELECT id FROM deleted_words);
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER social_word_reactions AFTER DELETE ON social_words
  REFERENCING OLD TABLE AS deleted_words
  FOR EACH STATEMENT EXECUTE FUNCTION social_clean_word_reactions();
--> statement-breakpoint
-- A public profile can have a wider audience than its conversations. A home supplies
-- neither an extra friendship nor another account's progress. Managed profiles have no Social.
CREATE FUNCTION social_word_visible(author uuid, reader uuid, what text, medium text)
RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT reader IS NOT NULL AND author IS NOT NULL
    AND (author = reader OR EXISTS (
      SELECT 1 FROM friendships f WHERE f.state = 'accepted'
        AND f.user_a = least(author, reader) AND f.user_b = greatest(author, reader)
    ))
    AND coast_feature_enabled(author, 'social') AND coast_feature_enabled(reader, 'social')
    AND NOT EXISTS (
      SELECT 1 FROM home_profiles h JOIN users u ON u.id = h.member_id
      WHERE h.member_id IN (author, reader) AND u.password_hash IS NULL
    )
    AND social_visible(author, reader, 'details', medium)
    AND CASE what
      WHEN 'review' THEN social_visible(author, reader, 'ratings', medium)
      WHEN 'comment' THEN social_visible(author, reader, 'activity', medium)
        AND social_visible(author, reader, 'progress', medium)
      WHEN 'reaction' THEN social_visible(author, reader, 'reactions', medium)
      ELSE false
    END
$$;
