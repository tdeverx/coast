-- As before, with asking to see a profile that is closed.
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
