CREATE TABLE "party_nights" (
	"room_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"media_id" uuid NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	CONSTRAINT "party_nights_room_id_user_id_pk" PRIMARY KEY("room_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "party_nights" ADD CONSTRAINT "party_nights_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "party_nights" ADD CONSTRAINT "party_nights_media_id_works_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."works"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "party_nights_user_idx" ON "party_nights" USING btree ("user_id","started_at");--> statement-breakpoint
CREATE INDEX "party_nights_media_idx" ON "party_nights" USING btree ("media_id");