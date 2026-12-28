CREATE TABLE "media_plan_guests" (
	"plan_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"answer" text DEFAULT 'asked' NOT NULL,
	"slots" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"wish" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "media_plan_guests_plan_id_user_id_pk" PRIMARY KEY("plan_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "media_plans" ADD COLUMN "name" text;--> statement-breakpoint
ALTER TABLE "media_plans" ADD COLUMN "titles" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "media_plans" ADD COLUMN "pause" integer DEFAULT 15 NOT NULL;--> statement-breakpoint
ALTER TABLE "media_plans" ADD COLUMN "slots" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "media_plans" ADD COLUMN "look" text;--> statement-breakpoint
ALTER TABLE "media_plans" ADD COLUMN "note" text;--> statement-breakpoint
ALTER TABLE "media_plans" ADD COLUMN "lets" jsonb DEFAULT '{"bring":false,"suggest":false,"control":false}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "media_plans" ADD COLUMN "remind" integer DEFAULT 15 NOT NULL;--> statement-breakpoint
ALTER TABLE "media_plans" ADD COLUMN "ideas" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "media_plan_guests" ADD CONSTRAINT "media_plan_guests_plan_id_media_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."media_plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media_plan_guests" ADD CONSTRAINT "media_plan_guests_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "media_plan_guests_user_idx" ON "media_plan_guests" USING btree ("user_id");