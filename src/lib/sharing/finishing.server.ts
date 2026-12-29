import type { getSql } from '#lib/server/db/index.js';

type Db = ReturnType<typeof getSql>;
/** The page of someone who just reached the end asks once more before it shows what comes after. */
const pageGraceSeconds = 30;

/**
 * A link that ran out starts nothing, but what already plays through it may go on: that one playback of that one viewer,
 * until it stops or reaches its own limit (finishBy). For queries with the viewer as v and the link as s.
 * A link that was taken back is checked apart from this, and always ends it.
 */
export const finishing = (db: Db) => db`exists(select 1 from playback_sessions f
  where f.id=v.playback_id and f.share_id=s.id and f.share_viewer_id=v.id and f.state<>'stopped' and f.expires_at>now())`;
/** The page around it stays a moment longer. It plays nothing. */
export const finishingPage = (db: Db) => db`(${finishing(db)} or v.ended_at>now()-${pageGraceSeconds}*interval '1 second'
  and exists(select 1 from playback_sessions f where f.id=v.playback_id and f.share_id=s.id and f.expires_at>now()))`;
export const openOrFinishing = (db: Db) => db`(s.expires_at>now() or ${finishing(db)})`;
