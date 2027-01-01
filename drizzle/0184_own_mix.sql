CREATE TABLE "mix_titles" (
	"user_id" uuid NOT NULL,
	"work_id" uuid NOT NULL,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "mix_titles_user_id_work_id_pk" PRIMARY KEY("user_id","work_id")
);
--> statement-breakpoint
CREATE TABLE "mixes" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"often" text DEFAULT 'sometimes' NOT NULL,
	"tells" boolean DEFAULT false NOT NULL,
	"list" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"places" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"before" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"since" integer DEFAULT 0 NOT NULL,
	"position_seconds" real DEFAULT 0 NOT NULL,
	"played_seconds" real DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "playback_sessions" ADD COLUMN "mix" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "mix_titles" ADD CONSTRAINT "mix_titles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mix_titles" ADD CONSTRAINT "mix_titles_work_id_works_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."works"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mixes" ADD CONSTRAINT "mixes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "mix_titles_work_idx" ON "mix_titles" USING btree ("work_id");
