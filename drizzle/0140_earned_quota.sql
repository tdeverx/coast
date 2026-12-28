CREATE TABLE "request_quotas" (
	"user_id" uuid NOT NULL,
	"instance_id" uuid NOT NULL,
	"usual" jsonb,
	"by_hand" boolean DEFAULT false NOT NULL,
	"moved" jsonb,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "request_quotas_user_id_instance_id_pk" PRIMARY KEY("user_id","instance_id")
);
--> statement-breakpoint
ALTER TABLE "media_requests" ADD COLUMN "counted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "request_quotas" ADD CONSTRAINT "request_quotas_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "request_quotas" ADD CONSTRAINT "request_quotas_instance_id_provider_instances_id_fk" FOREIGN KEY ("instance_id") REFERENCES "public"."provider_instances"("id") ON DELETE cascade ON UPDATE no action;