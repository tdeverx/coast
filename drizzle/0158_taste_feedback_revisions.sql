-- Private feedback invalidates this viewer's publication only, including on undo.
CREATE TRIGGER taste_statements_content_insert AFTER INSERT ON taste_statements
  REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT
  EXECUTE FUNCTION coast_content_revision_trigger('taste','select user_id::text as scope from changed');
--> statement-breakpoint
CREATE TRIGGER taste_statements_content_update AFTER UPDATE ON taste_statements
  REFERENCING OLD TABLE AS old_rows NEW TABLE AS new_rows FOR EACH STATEMENT
  EXECUTE FUNCTION coast_content_revision_trigger('taste','select user_id::text as scope from changed');
--> statement-breakpoint
CREATE TRIGGER taste_statements_content_delete AFTER DELETE ON taste_statements
  REFERENCING OLD TABLE AS old_rows FOR EACH STATEMENT
  EXECUTE FUNCTION coast_content_revision_trigger('taste','select user_id::text as scope from changed');
--> statement-breakpoint
CREATE TRIGGER not_interested_content_insert AFTER INSERT ON not_interested
  REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT
  EXECUTE FUNCTION coast_content_revision_trigger('taste','select user_id::text as scope from changed');
--> statement-breakpoint
CREATE TRIGGER not_interested_content_update AFTER UPDATE ON not_interested
  REFERENCING OLD TABLE AS old_rows NEW TABLE AS new_rows FOR EACH STATEMENT
  EXECUTE FUNCTION coast_content_revision_trigger('taste','select user_id::text as scope from changed');
--> statement-breakpoint
CREATE TRIGGER not_interested_content_delete AFTER DELETE ON not_interested
  REFERENCING OLD TABLE AS old_rows FOR EACH STATEMENT
  EXECUTE FUNCTION coast_content_revision_trigger('taste','select user_id::text as scope from changed');
