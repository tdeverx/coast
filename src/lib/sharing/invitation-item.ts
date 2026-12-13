import type { MediaHeroPresentation, MediaView } from '#lib/ui/types.js';
type Presentation = Awaited<ReturnType<typeof import('./presentation.server.js').sharedPresentation>>;
type Card = Omit<Presentation,'hasTrailer'|'serverTime'|'publicCrew'|'publicScore'|'certificate'> & {certificate?:string};

// Select public presentation fields only. A share ID is never a catalogue work ID.
export function invitationItem(card: Card): MediaView | MediaHeroPresentation {
  const fields = {
    id: 'invitation:' + card.id, title: card.title, poster: card.poster, backdrop: card.backdrop,
    overview: card.overview, genres: card.genres ?? [], year: card.year, runtimeMinutes: card.minutes
  };
  if (card.kind !== 'movie' && card.kind !== 'episode')
    return { ...fields, kind: card.kind, href: '/share' };

  return {
    ...fields, logo:card.logo, showTitle:card.showTitle, certification:card.certificate, kind: card.kind, seasonNumber: card.season ?? undefined, episodeNumber: card.episode ?? undefined,
    // No catalogue access, trailer lookup, account progress, or owner preferences.
    available: false, canOpen: true, progress: 0, duration: 0, watched: false, playCount: 0,
    watchlist: false, favourite: false, collected: false, dropped: false, rating: null
  };
}
