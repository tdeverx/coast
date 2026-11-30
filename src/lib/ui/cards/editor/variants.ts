import type { CardKind } from './examples';
import type { CardLayoutTarget } from '../layout';
import { cardKindStyle } from '../kind-style';

export type CardVariant = {
  id: CardLayoutTarget;
  label: string;
  kind: CardKind;
};

export const variants: readonly [CardVariant, ...CardVariant[]] = [
  { id: 'movie', label: 'Movie', kind: 'movie' },
  { id: 'show', label: 'Show', kind: 'show' },
  { id: 'season', label: 'Season', kind: 'season' },
  { id: 'episode', label: 'Episode', kind: 'episode' },
  { id: 'box-set', label: 'Collection', kind: 'collection' },
  { id: 'album', label: 'Album', kind: 'album' },
  { id: 'track', label: 'Track', kind: 'track' },
  { id: 'game', label: 'Game', kind: 'game' },
  { id: 'book', label: 'Book', kind: 'book' },
  { id: 'comic', label: 'Comic', kind: 'comic' },
  { id: 'person', label: 'Person', kind: 'person' },
];

export const variantOptions = variants.map(option => ({ ...option, icon: cardKindStyle[option.kind].icon }));
