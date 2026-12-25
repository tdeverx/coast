CREATE TABLE "synced_messages" (
	"number" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "synced_messages_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"room_id" uuid NOT NULL,
	"sender_id" uuid,
	"kind" text NOT NULL,
	"body" text NOT NULL,
	"target" bigint,
	"media_id" uuid,
	"media_title" text,
	"second" integer,
	"hidden" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "synced_messages_kind_check" CHECK ("synced_messages"."kind" in ('message','reaction'))
);
--> statement-breakpoint
ALTER TABLE "synced_messages" ADD CONSTRAINT "synced_messages_sender_id_users_id_fk" FOREIGN KEY ("sender_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "synced_messages" ADD CONSTRAINT "synced_messages_target_synced_messages_number_fk" FOREIGN KEY ("target") REFERENCES "public"."synced_messages"("number") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "synced_messages_room_idx" ON "synced_messages" USING btree ("room_id","number");--> statement-breakpoint
CREATE INDEX "synced_messages_sender_idx" ON "synced_messages" USING btree ("sender_id");--> statement-breakpoint
CREATE INDEX "synced_messages_target_idx" ON "synced_messages" USING btree ("target") WHERE "synced_messages"."target" is not null;