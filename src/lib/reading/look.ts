// How someone likes a book to be set. It is kept on the device, as what reads well on a phone is not what reads well on a desk.
export type ReadingLook = { size: number; line: number; face: string; paper: string };
export const lines = { tight: 1.3, normal: 1.5, open: 1.75 };
/** The smallest and the largest text, in px. */
export const reach = { least: 13, most: 34 };
const KEY = 'coast:reading-look';
const usual = (phone: boolean): ReadingLook => ({ size: phone ? 18 : 19, line: lines.normal, face: 'literata', paper: 'paper' });

export function savedLook(phone: boolean): ReadingLook {
  const look = usual(phone);
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<ReadingLook>;
    if (Number.isFinite(kept.size)) look.size = Math.round(Math.min(reach.most, Math.max(reach.least, kept.size!)));
    if (Object.values(lines).includes(kept.line!)) look.line = kept.line!;
    if (typeof kept.face === 'string') look.face = kept.face;
    if (typeof kept.paper === 'string') look.paper = kept.paper;
  } catch { /* Without storage it starts as usual. */ }
  return look;
}
export function keepLook(look: ReadingLook) { try { localStorage.setItem(KEY, JSON.stringify(look)); } catch { /* It holds until the page is left. */ } }
