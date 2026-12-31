// Which kinds of media there are for whoever looks, as choices to narrow a page by. No looks in here.
import { categoryEnabled, type MediumFeatures } from '#lib/experimental.js';
import type { Choice } from './narrow';

/** What the page knows about whoever is signed in. */
type Signed = Partial<Omit<MediumFeatures, 'features'>> & { capabilities?: MediumFeatures['features'] };
export const hasMedia = (data: Signed, category: string) => categoryEnabled({ ...(data as MediumFeatures), features: data.capabilities }, category);

type Kind = '' | 'movie' | 'show' | 'music' | 'book' | 'comic' | 'game';
const each: (Choice<Kind> & { in: string })[] = [
  { value: 'movie', label: 'Movies', in: 'screen' }, { value: 'show', label: 'Shows', in: 'screen' }, { value: 'music', label: 'Music', in: 'music' },
  { value: 'book', label: 'Books', in: 'book' }, { value: 'comic', label: 'Comics', in: 'comic' }, { value: 'game', label: 'Games', in: 'game' },
];
/** Every kind by itself. */
export const kindsFor = (data: Signed): Choice<Kind>[] => [{ value: '', label: 'Everything' }, ...each.filter((one) => hasMedia(data, one.in)).map(({ value, label }) => ({ value, label }))];
