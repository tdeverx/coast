import type { IconName } from '#lib/ui/components/Icon.svelte';
import type { MediaCardDisplay, MediaCardShape } from '#lib/ui/types.js';

export const cardKindStyle: Record<MediaCardDisplay['kind'], {
  shape: MediaCardShape;
  icon: IconName;
}> = {
  movie: { shape: 'poster', icon: 'film' },
  show: { shape: 'poster', icon: 'party' },
  season: { shape: 'poster', icon: 'collection' },
  episode: { shape: 'fanart', icon: 'play' },
  collection: { shape: 'poster', icon: 'collection' },
  album: { shape: 'square', icon: 'collection' },
  track: { shape: 'square', icon: 'volume' },
  artist: { shape: 'circle', icon: 'user' },
  game: { shape: 'square', icon: 'gamepad' },
  book: { shape: 'poster', icon: 'library' },
  comic: { shape: 'poster', icon: 'image' },
  person: { shape: 'circle', icon: 'user' },
};
