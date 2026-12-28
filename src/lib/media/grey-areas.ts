/** The parts of the new interface that can keep a missing title's colours, by the name an account keeps them under. */
export const greyAreas = ['for-you', 'upcoming', 'library', 'titles', 'search', 'side'] as const;
export type GreyArea = (typeof greyAreas)[number];

const pages: Record<string, GreyArea> = { 'for-you': 'for-you', progress: 'for-you', planning: 'upcoming', library: 'library', lists: 'library', genres: 'library' };
/** Which part a page is. Whatever is opened from one of the others, like a title or a studio, counts as titles. */
export const greyAreaAt = (pathname: string): GreyArea => pages[pathname.split('/')[1] ?? ''] ?? 'titles';

type Kept = { monochromeMissing?: boolean; monochromeExcept?: readonly GreyArea[] };
/** Whether what is missing is in black and white there. It is everywhere, until someone says otherwise. */
export const isGreyIn = (area: GreyArea, { monochromeMissing, monochromeExcept }: Kept) => monochromeMissing !== false && !monochromeExcept?.includes(area);
