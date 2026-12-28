CREATE TABLE "audiobook_access" (
	"connection_id" uuid NOT NULL,
	"audiobook_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"verified_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "audiobook_access_connection_id_audiobook_id_pk" PRIMARY KEY("connection_id","audiobook_id")
);
--> statement-breakpoint
CREATE TABLE "audiobook_files" (
	"audiobook_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"external_id" text NOT NULL,
	"title" text NOT NULL,
	"container" text,
	"seconds" double precision NOT NULL,
	"chapters" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "audiobook_files_audiobook_id_position_pk" PRIMARY KEY("audiobook_id","position")
);
--> statement-breakpoint
CREATE TABLE "audiobook_progress" (
	"user_id" uuid NOT NULL,
	"audiobook_id" uuid NOT NULL,
	"seconds" double precision DEFAULT 0 NOT NULL,
	"finished_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "audiobook_progress_user_id_audiobook_id_pk" PRIMARY KEY("user_id","audiobook_id"),
	CONSTRAINT "audiobook_progress_seconds_check" CHECK ("audiobook_progress"."seconds">=0)
);
--> statement-breakpoint
CREATE TABLE "audiobooks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"instance_id" uuid NOT NULL,
	"key" text NOT NULL,
	"title" text NOT NULL,
	"authors" text[] DEFAULT '{}' NOT NULL,
	"year" integer,
	"seconds" double precision NOT NULL,
	"identifier" text,
	"cover_item" text,
	"work_id" uuid,
	"by_hand" boolean DEFAULT false NOT NULL,
	"looked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "audiobooks_bounds_check" CHECK (length("audiobooks"."title") between 1 and 500 and "audiobooks"."seconds">0)
);
--> statement-breakpoint
ALTER TABLE "audiobook_access" ADD CONSTRAINT "audiobook_access_connection_id_provider_connections_id_fk" FOREIGN KEY ("connection_id") REFERENCES "public"."provider_connections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audiobook_access" ADD CONSTRAINT "audiobook_access_audiobook_id_audiobooks_id_fk" FOREIGN KEY ("audiobook_id") REFERENCES "public"."audiobooks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audiobook_access" ADD CONSTRAINT "audiobook_access_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audiobook_files" ADD CONSTRAINT "audiobook_files_audiobook_id_audiobooks_id_fk" FOREIGN KEY ("audiobook_id") REFERENCES "public"."audiobooks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audiobook_progress" ADD CONSTRAINT "audiobook_progress_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audiobook_progress" ADD CONSTRAINT "audiobook_progress_audiobook_id_audiobooks_id_fk" FOREIGN KEY ("audiobook_id") REFERENCES "public"."audiobooks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audiobooks" ADD CONSTRAINT "audiobooks_instance_id_provider_instances_id_fk" FOREIGN KEY ("instance_id") REFERENCES "public"."provider_instances"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audiobooks" ADD CONSTRAINT "audiobooks_work_id_reading_works_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."reading_works"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audiobook_access_user_idx" ON "audiobook_access" USING btree ("user_id","audiobook_id");--> statement-breakpoint
CREATE INDEX "audiobook_access_book_idx" ON "audiobook_access" USING btree ("audiobook_id");--> statement-breakpoint
CREATE INDEX "audiobook_progress_book_idx" ON "audiobook_progress" USING btree ("audiobook_id");--> statement-breakpoint
CREATE UNIQUE INDEX "audiobooks_key_unique" ON "audiobooks" USING btree ("instance_id","key");--> statement-breakpoint
CREATE INDEX "audiobooks_work_idx" ON "audiobooks" USING btree ("work_id");