CREATE TABLE "taste_trial" (
	"user_id" uuid NOT NULL,
	"work_id" uuid NOT NULL,
	"medium" text NOT NULL,
	"stars" real,
	"today" real,
	"trial" real,
	"growing" real,
	"ratings" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "taste_trial_user_id_work_id_pk" PRIMARY KEY("user_id","work_id")
);
--> statement-breakpoint
ALTER TABLE "taste_trial" ADD CONSTRAINT "taste_trial_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "taste_trial" ADD CONSTRAINT "taste_trial_work_id_works_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."works"("id") ON DELETE cascade ON UPDATE no action;