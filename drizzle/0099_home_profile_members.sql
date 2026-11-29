WITH legacy AS MATERIALIZED (
  SELECT id AS profile_id,gen_random_uuid() AS member_id,name FROM home_profiles
  WHERE member_id IS NULL AND NOT owner_profile
), created AS (
  INSERT INTO users (id,username,settings,access_defaults)
  SELECT member_id,'home-'||member_id::text,jsonb_build_object('profile',jsonb_build_object('displayName',name),
    'featurePermissions','{"music":false,"book":false,"comic":false,"game":false,"social":false}'::jsonb),
    '{"libraryOnly":true,"social":false,"sharing":false,"requests":false,"parties":false}'::jsonb
  FROM legacy RETURNING id
)
UPDATE home_profiles p SET member_id=created.id
FROM legacy JOIN created ON created.id=legacy.member_id
WHERE p.id=legacy.profile_id;
--> statement-breakpoint
CREATE FUNCTION coast_remove_home_member() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.member_id IS NOT NULL THEN
    DELETE FROM users WHERE id=OLD.member_id AND password_hash IS NULL AND access_defaults->>'libraryOnly'='true';
  END IF;
  RETURN OLD;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER home_profiles_remove_managed_member AFTER DELETE ON home_profiles
FOR EACH ROW EXECUTE FUNCTION coast_remove_home_member();
