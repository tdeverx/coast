ALTER TABLE metadata_overrides DROP CONSTRAINT metadata_overrides_media_id_media_id_fk;
ALTER TABLE metadata_overrides ADD CONSTRAINT metadata_overrides_media_id_works_id_fk FOREIGN KEY (media_id) REFERENCES works(id) ON DELETE CASCADE;
ALTER TABLE metadata_locks DROP CONSTRAINT metadata_locks_media_id_media_id_fk;
ALTER TABLE metadata_locks ADD CONSTRAINT metadata_locks_media_id_works_id_fk FOREIGN KEY (media_id) REFERENCES works(id) ON DELETE CASCADE;
ALTER TABLE metadata_overrides ADD COLUMN artwork jsonb NOT NULL DEFAULT '{}'::jsonb;
