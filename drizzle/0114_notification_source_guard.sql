-- PostgreSQL can evaluate target expressions before WHERE predicates. Guard the
-- UUID conversion inside CASE so unrelated notification source keys stay text.
CREATE OR REPLACE FUNCTION coast_notification_visible(viewer_id uuid, kind_name text, payload jsonb, source text) RETURNS boolean LANGUAGE sql STABLE AS $$
 SELECT social_notification_visible(viewer_id,kind_name,payload) AND NOT EXISTS(
   SELECT 1 FROM works w WHERE w.id IN (
     SELECT media_id FROM synced_rooms WHERE kind_name='synced-invite' AND id::text=payload->>'subjectId'
     UNION ALL SELECT work_id FROM social_recommendations WHERE kind_name='recommendation' AND id::text=payload->>'subjectId'
     UNION ALL SELECT work_id FROM social_activity WHERE kind_name='reaction' AND id::text=payload->>'subjectId'
     UNION ALL SELECT media_id FROM media_requests WHERE kind_name='request' AND (id::text=payload->>'subjectId' OR source LIKE 'seerr:'||instance_id||':'||external_id||':%') AND user_id=viewer_id
     UNION ALL SELECT CASE WHEN kind_name='availability' AND source~*'^available:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       THEN substring(source from 11)::uuid END
   ) AND NOT coast_category_enabled(viewer_id,w.category))
$$;
