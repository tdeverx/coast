-- Like reactions, a change belongs to the speaker's social revision. Only their
-- own account and accepted friends follow that revision on the next refresh.
CREATE TRIGGER social_words_content_insert AFTER INSERT ON social_words
  REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT
  EXECUTE FUNCTION coast_content_revision_trigger('social','select user_id::text as scope from changed');
--> statement-breakpoint
CREATE TRIGGER social_words_content_update AFTER UPDATE ON social_words
  REFERENCING OLD TABLE AS old_rows NEW TABLE AS new_rows FOR EACH STATEMENT
  EXECUTE FUNCTION coast_content_revision_trigger('social','select user_id::text as scope from changed');
--> statement-breakpoint
CREATE TRIGGER social_words_content_delete AFTER DELETE ON social_words
  REFERENCING OLD TABLE AS old_rows FOR EACH STATEMENT
  EXECUTE FUNCTION coast_content_revision_trigger('social','select user_id::text as scope from changed');
