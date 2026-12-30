CREATE TABLE "title_taste" (
	"user_id" uuid NOT NULL,
	"work_id" uuid NOT NULL,
	"how" smallint NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "title_taste_user_id_work_id_pk" PRIMARY KEY("user_id","work_id"),
	CONSTRAINT "title_taste_how" CHECK ("title_taste"."how" in (-2,-1,1,2))
);
--> statement-breakpoint
ALTER TABLE "title_taste" ADD CONSTRAINT "title_taste_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "title_taste" ADD CONSTRAINT "title_taste_work_id_works_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."works"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "title_taste_work_idx" ON "title_taste" USING btree ("work_id");
--> statement-breakpoint
-- Private feedback invalidates this viewer's publication only, including on undo.
CREATE TRIGGER title_taste_content_insert AFTER INSERT ON title_taste
  REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT
  EXECUTE FUNCTION coast_content_revision_trigger('taste','select user_id::text as scope from changed');
--> statement-breakpoint
CREATE TRIGGER title_taste_content_update AFTER UPDATE ON title_taste
  REFERENCING OLD TABLE AS old_rows NEW TABLE AS new_rows FOR EACH STATEMENT
  EXECUTE FUNCTION coast_content_revision_trigger('taste','select user_id::text as scope from changed');
--> statement-breakpoint
CREATE TRIGGER title_taste_content_delete AFTER DELETE ON title_taste
  REFERENCING OLD TABLE AS old_rows FOR EACH STATEMENT
  EXECUTE FUNCTION coast_content_revision_trigger('taste','select user_id::text as scope from changed');
