// The colours someone can pick, each with a small picture of itself: for a theme's materials and for subtitles alike, so both lists are the same.
import { swatchOf, type Tint } from 'coastal';
import { tints } from 'coastal/plain';

export const said = (word: string) => word[0]!.toUpperCase() + word.slice(1);
export const colours = () => (Object.keys(tints) as Tint[]).map((value) => ({ value: value as string, label: said(value), art: swatchOf(value) }));
