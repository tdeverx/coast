-- The old SQL function planned every possible subject lookup for each notice.
-- Keep the social and work policies, but prepare only the relevant lookup.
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
