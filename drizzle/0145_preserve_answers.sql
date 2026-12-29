ALTER TABLE "social_words" DROP CONSTRAINT "social_words_body";--> statement-breakpoint
ALTER TABLE "social_words" ADD CONSTRAINT "social_words_body" CHECK (case when "social_words"."body" is null then "social_words"."parent_id" is null
    else char_length("social_words"."body") between 1 and 2000 and btrim("social_words"."body") <> '' end);