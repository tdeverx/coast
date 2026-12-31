import {topicName} from '#lib/topics.js';
/** Display labels stay separate from provider and queue identifiers. */
const labels: Record<string, string> = {
  coast: 'Coast',
  jellyfin: 'Jellyfin',
  trakt: 'Trakt',
  discord: 'Discord',
  seerr: 'Seerr',
  tmdb: 'TMDB',
  igdb: 'IGDB',
  'comic-vine': 'Comic Vine',
  openlibrary: 'Open Library',
  reading: 'Reading',
  planned: 'Planned',
  'in-progress': 'In progress',
  completed: 'Completed',
  paused: 'Paused',
  dropped: 'Dropped',
  pending: 'Queued',
  running: 'Running',
  failed: 'Failed',
  succeeded: 'Completed',
  cancelled: 'Cancelled',
  approved: 'Approved',
  declined: 'Declined',
  available: 'Available',
  processing: 'In progress',
  partial: 'Partly available',
  unavailable: 'Unavailable',
  watch: 'Watched',
  unwatch: 'Unwatched',
  history: 'Watch history',
  progress: 'Playback progress',
  trackingStatus: 'Show tracking status',
  rewatch: 'Rewatch start date',
  favourite: 'Favourites',
  watchlist: 'Watchlist',
  ratings: 'Rating',
  ratingOrder: 'Rating order',
  mechanics: 'Game modes',
  collection: 'Collection',
  list: 'List',
  'catalogue.user-scan': 'Discover user-linked titles',
  'tmdb.refresh': 'Refresh shared TMDB metadata',
  'taste.refresh':'Taste profiles',
  'tmdb.recommendations':'Refresh TMDB recommendations',
  'igdb.recommendations':'Refresh similar games',
  'trakt.recommendations':'Refresh Trakt recommendations',
  'trakt.air-schedule':'Refresh episode airtimes',
  'jellyfin.library': 'Scan shared Jellyfin library',
  'jellyfin.bootstrap': 'Import Jellyfin personal activity',
  'steam.appinfo': 'Game versions & playtests',
  'igdb.steam-metadata': 'Match Steam game metadata',
  'jellyfin.sync': 'Sync Jellyfin user activity',
  'jellyfin.user-state': 'Update Jellyfin tracking',
  'jellyfin.scrobble': 'Report Jellyfin playback',
  'trakt.import': 'Import Trakt tracking',
  'trakt.lists-import': 'Import Trakt lists',
  'trakt.collection-project': 'Update Trakt Collection',
  'trakt.collection-review': 'Review Trakt Collection entry',
  'trakt.collection-cleanup': 'Approved Trakt Collection cleanup',
  'jellyfin.reconcile': 'Reconcile server tracking',
  'trakt.export': 'Update Trakt tracking',
  'trakt.progress': 'Update Trakt playback progress',
  'trakt.scrobble': 'Report Trakt playback',
  'trakt.list-export': 'Update Trakt list',
  'trakt.list-delete': 'Delete Trakt list',
  'seerr.sync': 'Update request status',
  'seerr.request': 'Send request',
  'seerr.manage': 'Update request',
  'seerr.report': 'Send report',
  'history.remove': 'Remove matching history',
  'benchmark.run': 'Local performance benchmark',
};
export function genreLabel(value: string): string {
  return topicName(value);
}
export function displayLabel(value: string): string {
  return (
    labels[value] ?? value.replace(/[._-]+/g, ' ').replace(/^\w/, (letter) => letter.toUpperCase())
  );
}

/** The Details action names its episode even when a share has no resume history. */
export function screenPlayLabel(item:{kind:string;seasonNumber?:number|null;episodeNumber?:number|null},resume=false) {
  const verb=resume?'Resume':'Play';
  return item.kind==='episode'
    ? `${verb} S${String(item.seasonNumber ?? 0).padStart(2,'0')}E${String(item.episodeNumber ?? 0).padStart(2,'0')}`
    : verb;
}
