CREATE TABLE "game_achievement_states" (
	"user_id" uuid NOT NULL,
	"achievement_id" uuid NOT NULL,
	"unlocked" boolean NOT NULL,
	"unlocked_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "game_achievement_states_user_id_achievement_id_pk" PRIMARY KEY("user_id","achievement_id")
);
--> statement-breakpoint
ALTER TABLE "game_achievement_states" ADD CONSTRAINT "game_achievement_states_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_achievement_states" ADD CONSTRAINT "game_achievement_states_achievement_id_game_achievements_id_fk" FOREIGN KEY ("achievement_id") REFERENCES "public"."game_achievements"("id") ON DELETE cascade ON UPDATE no action;