-- Browser PKCE replaces device/secret authentication. Reconnect without deleting
-- Coast history, linked identities, permissions, or queued outbound intent.
UPDATE outbox_actions a SET state='cancelled',locked_at=NULL,
 last_error='Reconnect Trakt with browser sign-in.',updated_at=now()
FROM provider_connections c JOIN provider_instances i ON i.id=c.instance_id
WHERE a.connection_id=c.id AND i.provider='trakt'
 AND a.kind IN ('trakt.import','trakt.lists-import','trakt.live','trakt.recommendations','catalogue.user-scan')
 AND a.state IN ('pending','running','failed');
--> statement-breakpoint
UPDATE social_live_state live SET work_id=NULL,remote_id=NULL,expires_at=NULL
FROM provider_connections c JOIN provider_instances i ON i.id=c.instance_id
WHERE live.connection_id=c.id AND i.provider='trakt'
 AND (live.work_id IS NOT NULL OR live.remote_id IS NOT NULL OR live.expires_at IS NOT NULL);
--> statement-breakpoint
UPDATE provider_connections c SET credentials=NULL,status='disconnected',updated_at=now()
FROM provider_instances i WHERE i.id=c.instance_id AND i.provider='trakt'
 AND (c.credentials IS NOT NULL OR c.status<>'disconnected');
