// What friends did can be narrowed by who, which kind, what they did and when: the choices, and what the server is asked for them. No looks in here.
import { activityTypeOptions } from '#lib/social/model.js';
import type { Choice } from '../narrow';

const medium: Record<string, string> = { movie: 'screen', show: 'screen', book: 'reading', comic: 'reading' };
export const times: Choice[] = [{ value: '', label: 'Any time' }, { value: 'month', label: 'The last month' }, { value: 'year', label: 'The last year' }];
/** What someone can have done with that kind. With all of them it is said for all of them. */
export const didsFor = (kind: string): Choice[] => activityTypeOptions(medium[kind] ?? (kind || 'all')).map(({ value, label }) => (value === 'all' ? { value: '', label: 'Anything' } : { value, label: kind || value !== 'consumed' ? label : 'Watched, heard, read or played', short: kind || value !== 'consumed' ? undefined : 'done' }));
export type Sift = { who: string; kind: string; did: string; when: string };
/** What the server is asked. */
export const sifted = ({ who, kind, did, when }: Sift) => ({ ...(who && { friendId: who }), ...(kind === 'music' ? { category: kind } : kind && { mediaKind: kind }), ...(did && { activityType: did }), ...(when && { period: when }) });
