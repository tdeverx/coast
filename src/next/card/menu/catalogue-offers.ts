// What someone may do with a game, a book, a comic, a volume or music, as the classic menu decides it.
// What the server would refuse at this moment is left out as well, like logging a session of a game that is finished.
import { mayTitles, type AdminAreas } from '#lib/auth/admin-areas.js';
import { categoryEnabled } from '#lib/experimental.js';
import type { FeatureValues } from '#lib/features.js';
import type { WorkActionState } from '#lib/media/work-actions.js';
import { canPlayMusicCard } from '#lib/music/presentation.js';
import type { Made } from '../badges';

export type CatalogueKind = Extract<Made, 'game' | 'book' | 'comic' | 'volume' | 'album' | 'track' | 'artist'>;
/** The title a menu is about. */
export type Thing = {
  id: string; kind: CatalogueKind; name: string;
  /** Its id in Coast. Music that came straight from a service can be without. */
  workId?: string;
  /** The service it comes from, to play it or to look it up there. */
  connectionId?: string;
  available?: boolean;
  /** Where its page is. */
  href?: string;
};
/** What the page knows about whoever is signed in: `page.data`, as it is. */
export type Viewer = {
  user?: { role?: string; owner?: boolean; areas?: AdminAreas; access?: { libraryOnly?: boolean } | null; settings?: { profile?: { backgroundMediaId?: string | null } } } | null;
  capabilities?: Partial<FeatureValues>;
  experiments?: { planning?: boolean } | null;
  experimentalMusic?: boolean; experimentalGaming?: boolean; experimentalBooks?: boolean; experimentalComics?: boolean; experimentalParties?: boolean;
  playbackSharing?: boolean;
};
/** How things are with it now, as far as that decides what can be done. */
export type Standing = Partial<Pick<WorkActionState, 'game' | 'reading' | 'activeCheckin'>>;

export const heard = (kind: CatalogueKind) => kind === 'album' || kind === 'track' || kind === 'artist';
export const paged = (kind: CatalogueKind) => kind === 'book' || kind === 'comic';
const mediumOf = (kind: CatalogueKind) => (heard(kind) ? 'music' : kind === 'volume' ? 'comic' : kind);
/** Playing it again, and not done with that yet. */
export const replays = ({ game }: Standing) => !!game?.playthrough?.repeat && ['planned', 'in-progress', 'paused'].includes(game.playthrough.status);
const out = (day?: string | null, now = Date.now()) => !!day && Date.parse(`${day}T00:00:00.000Z`) <= now;

/** `looking`: on someone else's profile or library. Without `standing` only what does not depend on it is offered. */
export function offersOf(viewer: Viewer, { kind, workId, connectionId, available }: Thing, standing: Standing = {}, looking = false) {
  const { user, capabilities: can = {}, experimentalMusic = false, experimentalGaming = false, experimentalBooks = false, experimentalComics = false } = viewer;
  // The server turns away nearly everything from someone who only has a library, and all of a medium that is off.
  const use = !!user && !looking && !user.access?.libraryOnly && categoryEnabled({ features: can, experimentalMusic, experimentalGaming, experimentalBooks, experimentalComics }, mediumOf(kind));
  const known = use && !!workId && kind !== 'volume', music = heard(kind), reads = paged(kind), game = kind === 'game', admin = use && user?.role === 'admin';
  const round = known && game ? standing.game?.playthrough ?? undefined : undefined, reading = known && reads ? standing.reading ?? undefined : undefined;
  const state = round?.status ?? reading?.state, checked = known ? standing.activeCheckin ?? undefined : undefined;
  const play = use && music && can.playback !== false && canPlayMusicCard({ kind: kind as 'track', available, workId, connectionId });
  const read = known && reads && !!available && can.reader !== false, social = can.social !== false, replaying = known && replays(standing);
  const plan = known && !!viewer.experiments?.planning;
  return {
    /** Anything at all. Without it a card only opens. */
    use, play, shuffle: play && kind !== 'track', read,
    /** Music that Coast has to look up before it can do anything else with it. */
    lookUp: use && music && !workId && !!connectionId,

    checkIn: known && can.presence !== false && !checked, checkOut: !!checked,
    /** One that runs by itself ends by itself. */
    finishCheckIn: checked?.mode === 'manual',

    rate: known, react: known && social, recommend: known && social,
    /** Played, read or listened to, now or on a day. */
    mark: known, markOnRelease: known && game && out(standing.game?.releaseDate),
    again: known && ((game && !replaying) || (reads && reading?.state === 'completed' && !reading.rereadId)),
    endAgain: replaying || !!reading?.rereadId,

    /** Another time through a game. */
    start: known && game, rounds: known && game, session: state === 'planned' && game || state === 'in-progress',
    /** How far you are. */
    progress: !!round || (known && reads),
    pause: state === 'in-progress' || state === 'reading', resume: state === 'paused', hide: !!state && state !== 'dropped', show: state === 'dropped',
    edition: known && game, platform: known && game,

    queue: known && !reads, keep: known, lists: known, background: known,
    /** Each time, to take out one by one. Of a game those are its sessions. */
    past: known && (!game || !!round),
    /** The page with what happened with it. */
    history: known && game || use && kind === 'volume' && social,
    unread: !!reading, forget: !!reading || (known && kind === 'track'),
    issues: use && kind === 'volume',

    link: (known && kind === 'track' && !!available || read) && !!viewer.playbackSharing,
    plan, party: plan && kind === 'track' && !!viewer.experimentalParties,

    admin, metadata: use && known && mayTitles(user), refresh: admin && known && game, taste: admin && can.personalisation === true && (known || kind === 'volume'),
  };
}
export type Offers = ReturnType<typeof offersOf>;
