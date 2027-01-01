CREATE TABLE "club_ideas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"club_id" uuid NOT NULL,
	"work_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"why" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "club_ideas_why" CHECK ("club_ideas"."why" is null or char_length("club_ideas"."why") between 1 and 140)
);
--> statement-breakpoint
CREATE TABLE "club_members" (
	"club_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"invited_by" uuid,
	"joined_at" timestamp with time zone,
	"shares" boolean DEFAULT true NOT NULL,
	"chat_read_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "club_members_club_id_user_id_pk" PRIMARY KEY("club_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "club_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"club_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"edited_at" timestamp with time zone,
	CONSTRAINT "club_messages_body" CHECK (char_length("club_messages"."body") between 1 and 2000 and btrim("club_messages"."body") <> '')
);
--> statement-breakpoint
CREATE TABLE "club_reactions" (
	"user_id" uuid NOT NULL,
	"word_id" uuid,
	"message_id" uuid,
	"emoji" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "club_reactions_target" CHECK (num_nonnulls("club_reactions"."word_id", "club_reactions"."message_id") = 1),
	CONSTRAINT "club_reactions_emoji" CHECK ("club_reactions"."emoji" in ('❤️','😂','😮','😢','🔥'))
);
--> statement-breakpoint
CREATE TABLE "club_tracks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"club_id" uuid NOT NULL,
	"work_id" uuid NOT NULL,
	"added_by" uuid,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "club_votes" (
	"idea_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "club_votes_idea_id_user_id_pk" PRIMARY KEY("idea_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "club_words" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"track_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"parent_id" uuid,
	"place_id" uuid,
	"at" integer,
	"finished" boolean DEFAULT false NOT NULL,
	"body" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"edited_at" timestamp with time zone,
	CONSTRAINT "club_words_body" CHECK (case when "club_words"."body" is null then "club_words"."parent_id" is null else char_length("club_words"."body") between 1 and 2000 and btrim("club_words"."body") <> '' end),
	CONSTRAINT "club_words_at" CHECK ("club_words"."at" >= 0 and not "club_words"."finished" or "club_words"."at" is null),
	CONSTRAINT "club_words_reply" CHECK ("club_words"."parent_id" is null or "club_words"."parent_id" <> "club_words"."id" and "club_words"."place_id" is null and "club_words"."at" is null and not "club_words"."finished")
);
--> statement-breakpoint
CREATE TABLE "clubs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"owner_id" uuid,
	"shared" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "clubs_name" CHECK (char_length("clubs"."name") between 1 and 40 and btrim("clubs"."name") <> '')
);
--> statement-breakpoint
ALTER TABLE "media_plans" ADD COLUMN "club_id" uuid;--> statement-breakpoint
ALTER TABLE "club_ideas" ADD CONSTRAINT "club_ideas_club_id_clubs_id_fk" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_ideas" ADD CONSTRAINT "club_ideas_work_id_works_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."works"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_ideas" ADD CONSTRAINT "club_ideas_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_members" ADD CONSTRAINT "club_members_club_id_clubs_id_fk" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_members" ADD CONSTRAINT "club_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_members" ADD CONSTRAINT "club_members_invited_by_users_id_fk" FOREIGN KEY ("invited_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_messages" ADD CONSTRAINT "club_messages_club_id_clubs_id_fk" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_messages" ADD CONSTRAINT "club_messages_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_reactions" ADD CONSTRAINT "club_reactions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_reactions" ADD CONSTRAINT "club_reactions_word_id_club_words_id_fk" FOREIGN KEY ("word_id") REFERENCES "public"."club_words"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_reactions" ADD CONSTRAINT "club_reactions_message_id_club_messages_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."club_messages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_tracks" ADD CONSTRAINT "club_tracks_club_id_clubs_id_fk" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_tracks" ADD CONSTRAINT "club_tracks_work_id_works_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."works"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_tracks" ADD CONSTRAINT "club_tracks_added_by_users_id_fk" FOREIGN KEY ("added_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_votes" ADD CONSTRAINT "club_votes_idea_id_club_ideas_id_fk" FOREIGN KEY ("idea_id") REFERENCES "public"."club_ideas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_votes" ADD CONSTRAINT "club_votes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_words" ADD CONSTRAINT "club_words_track_id_club_tracks_id_fk" FOREIGN KEY ("track_id") REFERENCES "public"."club_tracks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_words" ADD CONSTRAINT "club_words_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_words" ADD CONSTRAINT "club_words_parent_id_club_words_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."club_words"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clubs" ADD CONSTRAINT "clubs_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "club_ideas_work_unique" ON "club_ideas" USING btree ("club_id","work_id");--> statement-breakpoint
CREATE INDEX "club_ideas_work_idx" ON "club_ideas" USING btree ("work_id");--> statement-breakpoint
CREATE INDEX "club_ideas_user_idx" ON "club_ideas" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "club_members_user_idx" ON "club_members" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "club_members_invited_by_idx" ON "club_members" USING btree ("invited_by");--> statement-breakpoint
CREATE INDEX "club_messages_club_idx" ON "club_messages" USING btree ("club_id","created_at","id");--> statement-breakpoint
CREATE INDEX "club_messages_user_idx" ON "club_messages" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "club_reactions_word_unique" ON "club_reactions" USING btree ("word_id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "club_reactions_message_unique" ON "club_reactions" USING btree ("message_id","user_id");--> statement-breakpoint
CREATE INDEX "club_reactions_user_idx" ON "club_reactions" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "club_tracks_now_unique" ON "club_tracks" USING btree ("club_id","work_id") WHERE "club_tracks"."finished_at" is null;--> statement-breakpoint
CREATE INDEX "club_tracks_club_idx" ON "club_tracks" USING btree ("club_id","finished_at","started_at");--> statement-breakpoint
CREATE INDEX "club_tracks_work_idx" ON "club_tracks" USING btree ("work_id");--> statement-breakpoint
CREATE INDEX "club_tracks_added_by_idx" ON "club_tracks" USING btree ("added_by");--> statement-breakpoint
CREATE INDEX "club_votes_user_idx" ON "club_votes" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "club_words_track_idx" ON "club_words" USING btree ("track_id","created_at","id");--> statement-breakpoint
CREATE INDEX "club_words_user_idx" ON "club_words" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "club_words_parent_idx" ON "club_words" USING btree ("parent_id");--> statement-breakpoint
CREATE INDEX "clubs_owner_idx" ON "clubs" USING btree ("owner_id");--> statement-breakpoint
ALTER TABLE "media_plans" ADD CONSTRAINT "media_plans_club_id_clubs_id_fk" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "media_plans_club_idx" ON "media_plans" USING btree ("club_id") WHERE "media_plans"."club_id" is not null;
--> statement-breakpoint
-- Whether someone is in a club. A profile without a password of its own has no part in what friends say, as with their comments.
CREATE FUNCTION coast_in_club(person uuid, club uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT FROM club_members m JOIN users u ON u.id = m.user_id
    WHERE m.club_id = club AND m.user_id = person AND m.joined_at IS NOT NULL AND NOT u.disabled
      AND NOT (u.password_hash IS NULL AND EXISTS (SELECT FROM home_profiles h WHERE h.member_id = person))
  ) AND coast_feature_enabled(person, 'social')
$$;
--> statement-breakpoint
-- People who are in a club together need not be friends, and can still spend an evening of it together.
CREATE FUNCTION coast_clubmates(one uuid, other uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT one <> other AND EXISTS (
    SELECT FROM club_members a JOIN club_members b ON b.club_id = a.club_id AND b.user_id = other AND b.joined_at IS NOT NULL
    WHERE a.user_id = one AND a.joined_at IS NOT NULL AND coast_in_club(one, a.club_id) AND coast_in_club(other, a.club_id)
  )
$$;
--> statement-breakpoint
CREATE FUNCTION coast_fellows(one uuid, other uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT FROM friendships f WHERE f.state = 'accepted' AND f.user_a = least(one, other) AND f.user_b = greatest(one, other)
  ) OR coast_clubmates(one, other)
$$;
--> statement-breakpoint
-- Who someone can ask into a club: a friend, or a friend of one. Who stands between the two has to take part as well.
CREATE FUNCTION coast_near(one uuid, other uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT one <> other AND EXISTS (
    SELECT FROM friendships f CROSS JOIN LATERAL (SELECT CASE WHEN f.user_a = one THEN f.user_b ELSE f.user_a END AS id) friend
    WHERE f.state = 'accepted' AND (f.user_a = one OR f.user_b = one) AND (friend.id = other OR EXISTS (
      SELECT FROM friendships g JOIN users u ON u.id = friend.id
      WHERE g.state = 'accepted' AND g.user_a = least(friend.id, other) AND g.user_b = greatest(friend.id, other)
        AND NOT u.disabled AND coast_feature_enabled(u.id, 'social')))
  )
$$;
--> statement-breakpoint
-- Whose picture a club shows someone: of everyone who is in it or asked, and of who asks them.
CREATE FUNCTION coast_club_face(person uuid, viewer uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT FROM club_members mine JOIN club_members theirs ON theirs.club_id = mine.club_id AND theirs.user_id = person
    WHERE mine.user_id = viewer AND mine.joined_at IS NOT NULL AND coast_in_club(viewer, mine.club_id)
  ) OR EXISTS (
    SELECT FROM club_members m WHERE m.user_id = viewer AND m.invited_by = person AND m.joined_at IS NULL AND coast_feature_enabled(viewer, 'social')
  )
$$;
--> statement-breakpoint
-- Who looks after a club: its owner, and without one that is still in it whoever joined first.
CREATE FUNCTION coast_club_owner(club uuid) RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT m.user_id FROM club_members m JOIN clubs c ON c.id = m.club_id
  WHERE m.club_id = club AND coast_in_club(m.user_id, club)
  ORDER BY (m.user_id = c.owner_id) IS TRUE DESC, m.joined_at, m.user_id LIMIT 1
$$;
--> statement-breakpoint
-- A club nobody is in any more is gone, with everything in it.
CREATE FUNCTION coast_empty_club() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM clubs c WHERE c.id = OLD.club_id AND NOT EXISTS (SELECT FROM club_members m WHERE m.club_id = c.id AND m.joined_at IS NOT NULL);
  RETURN NULL;
END
$$;
--> statement-breakpoint
CREATE TRIGGER club_members_empty AFTER DELETE ON club_members FOR EACH ROW EXECUTE FUNCTION coast_empty_club();
--> statement-breakpoint
-- A change reaches everyone in the club, and whoever is asked. What someone has read concerns only them.
CREATE TRIGGER club_members_content_insert AFTER INSERT ON club_members REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT
  EXECUTE FUNCTION coast_content_revision_trigger('clubs','select user_id::text as scope from changed union select m.user_id::text from club_members m where m.club_id in (select club_id from changed group by club_id,user_id having count(*)=1 or count(distinct to_jsonb(changed)-''chat_read_at'')>1)');
--> statement-breakpoint
CREATE TRIGGER club_members_content_update AFTER UPDATE ON club_members REFERENCING OLD TABLE AS old_rows NEW TABLE AS new_rows FOR EACH STATEMENT
  EXECUTE FUNCTION coast_content_revision_trigger('clubs','select user_id::text as scope from changed union select m.user_id::text from club_members m where m.club_id in (select club_id from changed group by club_id,user_id having count(*)=1 or count(distinct to_jsonb(changed)-''chat_read_at'')>1)');
--> statement-breakpoint
CREATE TRIGGER club_members_content_delete AFTER DELETE ON club_members REFERENCING OLD TABLE AS old_rows FOR EACH STATEMENT
  EXECUTE FUNCTION coast_content_revision_trigger('clubs','select user_id::text as scope from changed union select m.user_id::text from club_members m where m.club_id in (select club_id from changed group by club_id,user_id having count(*)=1 or count(distinct to_jsonb(changed)-''chat_read_at'')>1)');
--> statement-breakpoint
CREATE TRIGGER clubs_content_update AFTER UPDATE ON clubs REFERENCING OLD TABLE AS old_rows NEW TABLE AS new_rows FOR EACH STATEMENT
  EXECUTE FUNCTION coast_content_revision_trigger('clubs','select m.user_id::text as scope from changed c join club_members m on m.club_id=c.id');
--> statement-breakpoint
CREATE TRIGGER club_tracks_content_insert AFTER INSERT ON club_tracks REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT
  EXECUTE FUNCTION coast_content_revision_trigger('clubs','select m.user_id::text as scope from changed c join club_members m on m.club_id=c.club_id');
--> statement-breakpoint
CREATE TRIGGER club_tracks_content_update AFTER UPDATE ON club_tracks REFERENCING OLD TABLE AS old_rows NEW TABLE AS new_rows FOR EACH STATEMENT
  EXECUTE FUNCTION coast_content_revision_trigger('clubs','select m.user_id::text as scope from changed c join club_members m on m.club_id=c.club_id');
--> statement-breakpoint
CREATE TRIGGER club_tracks_content_delete AFTER DELETE ON club_tracks REFERENCING OLD TABLE AS old_rows FOR EACH STATEMENT
  EXECUTE FUNCTION coast_content_revision_trigger('clubs','select m.user_id::text as scope from changed c join club_members m on m.club_id=c.club_id');
--> statement-breakpoint
CREATE TRIGGER club_messages_content_insert AFTER INSERT ON club_messages REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT
  EXECUTE FUNCTION coast_content_revision_trigger('clubs','select m.user_id::text as scope from changed c join club_members m on m.club_id=c.club_id');
--> statement-breakpoint
CREATE TRIGGER club_messages_content_update AFTER UPDATE ON club_messages REFERENCING OLD TABLE AS old_rows NEW TABLE AS new_rows FOR EACH STATEMENT
  EXECUTE FUNCTION coast_content_revision_trigger('clubs','select m.user_id::text as scope from changed c join club_members m on m.club_id=c.club_id');
--> statement-breakpoint
CREATE TRIGGER club_messages_content_delete AFTER DELETE ON club_messages REFERENCING OLD TABLE AS old_rows FOR EACH STATEMENT
  EXECUTE FUNCTION coast_content_revision_trigger('clubs','select m.user_id::text as scope from changed c join club_members m on m.club_id=c.club_id');
--> statement-breakpoint
CREATE TRIGGER club_ideas_content_insert AFTER INSERT ON club_ideas REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT
  EXECUTE FUNCTION coast_content_revision_trigger('clubs','select m.user_id::text as scope from changed c join club_members m on m.club_id=c.club_id');
--> statement-breakpoint
CREATE TRIGGER club_ideas_content_update AFTER UPDATE ON club_ideas REFERENCING OLD TABLE AS old_rows NEW TABLE AS new_rows FOR EACH STATEMENT
  EXECUTE FUNCTION coast_content_revision_trigger('clubs','select m.user_id::text as scope from changed c join club_members m on m.club_id=c.club_id');
--> statement-breakpoint
CREATE TRIGGER club_ideas_content_delete AFTER DELETE ON club_ideas REFERENCING OLD TABLE AS old_rows FOR EACH STATEMENT
  EXECUTE FUNCTION coast_content_revision_trigger('clubs','select m.user_id::text as scope from changed c join club_members m on m.club_id=c.club_id');
--> statement-breakpoint
CREATE TRIGGER club_words_content_insert AFTER INSERT ON club_words REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT
  EXECUTE FUNCTION coast_content_revision_trigger('clubs','select m.user_id::text as scope from changed c join club_tracks t on t.id=c.track_id join club_members m on m.club_id=t.club_id');
--> statement-breakpoint
CREATE TRIGGER club_words_content_update AFTER UPDATE ON club_words REFERENCING OLD TABLE AS old_rows NEW TABLE AS new_rows FOR EACH STATEMENT
  EXECUTE FUNCTION coast_content_revision_trigger('clubs','select m.user_id::text as scope from changed c join club_tracks t on t.id=c.track_id join club_members m on m.club_id=t.club_id');
--> statement-breakpoint
CREATE TRIGGER club_words_content_delete AFTER DELETE ON club_words REFERENCING OLD TABLE AS old_rows FOR EACH STATEMENT
  EXECUTE FUNCTION coast_content_revision_trigger('clubs','select m.user_id::text as scope from changed c join club_tracks t on t.id=c.track_id join club_members m on m.club_id=t.club_id');
--> statement-breakpoint
CREATE TRIGGER club_votes_content_insert AFTER INSERT ON club_votes REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT
  EXECUTE FUNCTION coast_content_revision_trigger('clubs','select m.user_id::text as scope from changed c join club_ideas i on i.id=c.idea_id join club_members m on m.club_id=i.club_id');
--> statement-breakpoint
CREATE TRIGGER club_votes_content_delete AFTER DELETE ON club_votes REFERENCING OLD TABLE AS old_rows FOR EACH STATEMENT
  EXECUTE FUNCTION coast_content_revision_trigger('clubs','select m.user_id::text as scope from changed c join club_ideas i on i.id=c.idea_id join club_members m on m.club_id=i.club_id');
--> statement-breakpoint
CREATE TRIGGER club_reactions_content_insert AFTER INSERT ON club_reactions REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT
  EXECUTE FUNCTION coast_content_revision_trigger('clubs','select m.user_id::text as scope from changed c left join club_words w on w.id=c.word_id left join club_tracks t on t.id=w.track_id left join club_messages s on s.id=c.message_id join club_members m on m.club_id=coalesce(t.club_id,s.club_id)');
--> statement-breakpoint
CREATE TRIGGER club_reactions_content_update AFTER UPDATE ON club_reactions REFERENCING OLD TABLE AS old_rows NEW TABLE AS new_rows FOR EACH STATEMENT
  EXECUTE FUNCTION coast_content_revision_trigger('clubs','select m.user_id::text as scope from changed c left join club_words w on w.id=c.word_id left join club_tracks t on t.id=w.track_id left join club_messages s on s.id=c.message_id join club_members m on m.club_id=coalesce(t.club_id,s.club_id)');
--> statement-breakpoint
CREATE TRIGGER club_reactions_content_delete AFTER DELETE ON club_reactions REFERENCING OLD TABLE AS old_rows FOR EACH STATEMENT
  EXECUTE FUNCTION coast_content_revision_trigger('clubs','select m.user_id::text as scope from changed c left join club_words w on w.id=c.word_id left join club_tracks t on t.id=w.track_id left join club_messages s on s.id=c.message_id join club_members m on m.club_id=coalesce(t.club_id,s.club_id)');
--> statement-breakpoint
-- An evening of a club can be held by someone who is no friend of whoever comes.
CREATE OR REPLACE FUNCTION social_notification_visible(viewer_id uuid,kind_name text,payload jsonb) RETURNS boolean LANGUAGE sql STABLE AS $$
 SELECT (CASE WHEN kind_name IN ('friend-request','friend-accepted','recommendation','reaction') THEN coast_feature_enabled(viewer_id,'social')
 WHEN kind_name='synced-invite' THEN coast_feature_enabled(viewer_id,'parties')
 WHEN kind_name='planning' THEN coast_feature_enabled(viewer_id,'planning')
 WHEN kind_name='request' THEN coast_feature_enabled(viewer_id,'requests') ELSE true END)
 AND (payload->>'actorId' IS NULL OR kind_name NOT IN ('friend-request','friend-accepted','recommendation','reaction','synced-invite') OR coast_feature_enabled((payload->>'actorId')::uuid,'social'))
 AND (payload->>'workId' IS NULL OR EXISTS(SELECT 1 FROM works WHERE id=(payload->>'workId')::uuid AND coast_category_enabled(viewer_id,category)))
 AND CASE WHEN kind_name NOT IN ('friend-request','friend-accepted','recommendation','reaction','synced-invite','planning') THEN true WHEN payload IS NULL THEN true
 WHEN kind_name='synced-invite' THEN EXISTS(
   SELECT 1 FROM synced_rooms r JOIN synced_participants p ON p.room_id=r.id
   JOIN users u ON u.id=r.host_id WHERE r.id=(payload->>'subjectId')::uuid AND p.user_id=viewer_id
   AND r.ended_at IS NULL AND r.created_at>NOW()-INTERVAL '24 hours' AND NOT u.disabled AND coast_fellows(r.host_id,viewer_id)
   AND coast_feature_enabled(r.host_id,'parties'))
 WHEN kind_name='friend-request' THEN EXISTS(SELECT 1 FROM friendships f JOIN users u ON u.id=f.requested_by WHERE f.id=(payload->>'subjectId')::uuid AND f.state='pending' AND f.requested_by<>viewer_id AND (f.user_a=viewer_id OR f.user_b=viewer_id) AND NOT u.disabled)
 WHEN kind_name='recommendation' THEN EXISTS(SELECT 1 FROM social_recommendations r JOIN friendships f ON f.user_a=least(r.sender_id,r.recipient_id) AND f.user_b=greatest(r.sender_id,r.recipient_id) JOIN users u ON u.id=r.sender_id WHERE r.id=(payload->>'subjectId')::uuid AND r.recipient_id=viewer_id AND r.state='pending' AND f.state='accepted' AND NOT u.disabled)
 WHEN kind_name='reaction' THEN EXISTS(SELECT 1 FROM social_activity a JOIN works w ON w.id=a.work_id JOIN social_reactions r ON r.target_kind='activity' AND r.target_id=a.id AND r.user_id=(payload->>'actorId')::uuid WHERE a.id=(payload->>'subjectId')::uuid AND social_visible(a.user_id,viewer_id,a.section,w.category) AND social_visible(r.user_id,viewer_id,'reactions',w.category))
 ELSE social_visible((payload->>'actorId')::uuid,viewer_id,'details') OR coast_clubmates((payload->>'actorId')::uuid,viewer_id) END
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION coast_notification_visible(viewer_id uuid, kind_name text, payload jsonb, source text)
RETURNS boolean LANGUAGE plpgsql STABLE AS $$
DECLARE subject_work uuid;
BEGIN
  -- Old clients persisted transient feedback. Leave those rows untouched.
  IF kind_name = 'action-feedback' AND
     (payload #>> '{feedback,kind}' = 'info' OR payload #>> '{feedback,pending}' = 'true') THEN
    RETURN false;
  END IF;
  IF social_notification_visible(viewer_id, kind_name, payload) IS NOT TRUE THEN
    RETURN false;
  END IF;
  CASE kind_name
    -- Someone who asks to see a closed profile. It goes once it is open, or once they are no friends any more.
    WHEN 'profile-ask' THEN
      RETURN coast_feature_enabled(viewer_id, 'social') AND EXISTS (
        SELECT FROM friendships f JOIN users u ON u.id = (payload->>'actorId')::uuid
        WHERE f.state = 'accepted' AND f.user_a = least(viewer_id, u.id) AND f.user_b = greatest(viewer_id, u.id)
          AND NOT u.disabled AND coast_feature_enabled(u.id, 'social')
          AND NOT social_visible(viewer_id, u.id, 'details')
      );
    WHEN 'word-reply' THEN
      RETURN EXISTS (
        SELECT FROM social_words answer
        JOIN social_words root ON root.id = answer.parent_id AND root.work_id = answer.work_id
        JOIN social_words target ON target.id = (payload->>'targetId')::uuid
          AND coalesce(target.parent_id, target.id) = root.id AND target.work_id = root.work_id
        JOIN works w ON w.id = root.work_id
        WHERE answer.id = (payload->>'subjectId')::uuid AND answer.work_id = (payload->>'workId')::uuid
          AND answer.user_id = (payload->>'actorId')::uuid AND answer.user_id <> viewer_id
          AND target.user_id = viewer_id AND (target.kind = 'review' OR target.body IS NOT NULL)
          AND social_word_visible(answer.user_id, viewer_id, 'comment', w.category)
          AND social_word_visible(target.user_id, answer.user_id, target.kind, w.category)
          AND (root.id = target.id OR (
            social_word_visible(root.user_id, viewer_id, root.kind, w.category)
            AND social_word_visible(root.user_id, answer.user_id, root.kind, w.category)))
          AND CASE WHEN root.kind = 'review' THEN
            root.id = (payload->>'reviewId')::uuid AND EXISTS (
              SELECT FROM ratings WHERE user_id = root.user_id AND media_id = root.work_id)
          ELSE payload->>'reviewId' IS NULL END
      );
    -- An invitation goes once it is answered or taken back, and news of a club once someone is not in it any more.
    WHEN 'club-invite' THEN
      RETURN coast_feature_enabled(viewer_id, 'social') AND EXISTS (
        SELECT FROM club_members m WHERE m.club_id = (payload->>'subjectId')::uuid AND m.user_id = viewer_id AND m.joined_at IS NULL);
    WHEN 'club-news' THEN
      RETURN coast_in_club(viewer_id, (payload->>'subjectId')::uuid) AND EXISTS (
        SELECT FROM club_tracks t WHERE t.id = (payload->>'targetId')::uuid AND t.club_id = (payload->>'subjectId')::uuid AND t.finished_at IS NULL);
    WHEN 'club-reply' THEN
      RETURN coast_in_club(viewer_id, (payload->>'subjectId')::uuid) AND EXISTS (
        SELECT FROM club_words answer JOIN club_tracks t ON t.id = answer.track_id JOIN users u ON u.id = answer.user_id
        WHERE answer.id = (payload->>'targetId')::uuid AND t.club_id = (payload->>'subjectId')::uuid AND answer.body IS NOT NULL AND NOT u.disabled);
    WHEN 'availability' THEN
      IF source ~* '^available:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
        subject_work := substring(source from 11)::uuid;
      END IF;
    WHEN 'synced-invite' THEN
      SELECT media_id INTO subject_work FROM synced_rooms WHERE id::text = payload->>'subjectId';
    WHEN 'recommendation' THEN
      SELECT work_id INTO subject_work FROM social_recommendations WHERE id::text = payload->>'subjectId';
    WHEN 'reaction' THEN
      SELECT work_id INTO subject_work FROM social_activity WHERE id::text = payload->>'subjectId';
    WHEN 'request' THEN
      -- A legacy source can match more than one row. Check all matching works.
      RETURN NOT EXISTS (
        SELECT 1 FROM media_requests r JOIN works w ON w.id = r.media_id
        WHERE r.user_id = viewer_id
          AND (r.id::text = payload->>'subjectId' OR source LIKE 'seerr:'||r.instance_id||':'||r.external_id||':%')
          AND NOT coast_category_enabled(viewer_id, w.category)
      );
    ELSE RETURN true;
  END CASE;
  RETURN subject_work IS NULL OR NOT EXISTS (
    SELECT 1 FROM works w WHERE w.id = subject_work AND NOT coast_category_enabled(viewer_id, w.category)
  );
END
$$;
