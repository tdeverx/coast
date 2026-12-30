// The colours someone can pick, each with a small picture of itself: for a theme's materials and for subtitles alike, so both lists are the same.
import { scheme, swatchOf, type Tint } from 'coastal';
import { tints } from 'coastal/plain';

export const said = (word: string) => word[0]!.toUpperCase() + word.slice(1);
/** The two that go with the page are called by what they are on it now: `dark` is the colour of the page and `light` that of the words. */
const called = (tint: Tint) => said(scheme.now === 'dark' ? tint : tint === 'dark' ? 'light' : tint === 'light' ? 'dark' : tint);
export const colours = () => (Object.keys(tints) as Tint[]).map((value) => ({ value: value as string, label: called(value), art: swatchOf(value) }));
