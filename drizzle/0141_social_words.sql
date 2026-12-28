CREATE TABLE "social_words" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"work_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"parent_id" uuid,
	"place_id" uuid,
	"at" integer,
	"finished" boolean DEFAULT false NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"edited_at" timestamp with time zone,
	CONSTRAINT "social_words_kind" CHECK ("social_words"."kind" in ('comment','review')),
	CONSTRAINT "social_words_body" CHECK (char_length("social_words"."body") between 1 and 2000),
	CONSTRAINT "social_words_at" CHECK ("social_words"."at" is null or "social_words"."at" >= 0),
	CONSTRAINT "social_words_whole" CHECK (("social_words"."kind"='comment' and "social_words"."parent_id" is null) or ("social_words"."place_id" is null and "social_words"."at" is null and not "social_words"."finished"))
);
--> statement-breakpoint
ALTER TABLE "social_reactions" DROP CONSTRAINT "social_reaction_kind";--> statement-breakpoint
ALTER TABLE "social_words" ADD CONSTRAINT "social_words_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_words" ADD CONSTRAINT "social_words_work_id_works_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."works"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_words" ADD CONSTRAINT "social_words_parent_id_social_words_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."social_words"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_words" ADD CONSTRAINT "social_words_place_id_works_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."works"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "social_words_review_unique" ON "social_words" USING btree ("user_id","work_id") WHERE "social_words"."kind"='review';--> statement-breakpoint
CREATE INDEX "social_words_work_idx" ON "social_words" USING btree ("work_id","created_at");--> statement-breakpoint
CREATE INDEX "social_words_user_idx" ON "social_words" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "social_words_parent_idx" ON "social_words" USING btree ("parent_id") WHERE "social_words"."parent_id" is not null;--> statement-breakpoint
CREATE INDEX "social_words_place_idx" ON "social_words" USING btree ("place_id") WHERE "social_words"."place_id" is not null;--> statement-breakpoint
ALTER TABLE "social_reactions" ADD CONSTRAINT "social_reaction_kind" CHECK ("social_reactions"."target_kind" in ('work','activity','word'));