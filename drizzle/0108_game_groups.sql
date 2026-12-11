-- Existing parent links remain presentation evidence until their type is verified.
ALTER TABLE game_variants ADD COLUMN kind text CHECK (kind IN ('edition','port','playtest'));
ALTER TABLE games ADD COLUMN group_root_id uuid REFERENCES games(id) ON DELETE SET NULL;
CREATE INDEX games_group_root_idx ON games(group_root_id);
CREATE TABLE steam_app_info (
 app_id text PRIMARY KEY, name text, type text, parent_app_id text,
 observed_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE FUNCTION coast_game_root(work uuid) RETURNS uuid LANGUAGE sql STABLE AS $$
 SELECT coalesce((SELECT group_root_id FROM games WHERE id=work),work)
$$;
