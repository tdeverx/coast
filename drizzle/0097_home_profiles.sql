CREATE TABLE "home_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "home_profiles_name_check" CHECK (char_length("home_profiles"."name") between 1 and 32 and btrim("home_profiles"."name") <> '')
);
--> statement-breakpoint
ALTER TABLE "home_profiles" ADD CONSTRAINT "home_profiles_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "home_profiles_owner_order_idx" ON "home_profiles" USING btree ("owner_id","created_at","id");