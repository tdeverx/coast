import type { Moves } from '../../../system/feel';
/** Every needle, arm and pointer in the instruments: the page's spring with weight on the end. */
export const needle = (m: Moves) => ({ response: m.spring.response * 1.7, bounce: Math.min(.6, m.spring.bounce + .26) });
/** A point on a face, clockwise from the top. */
export const polar = (c: number, deg: number, r: number) => ({ x: c + Math.sin(deg * Math.PI / 180) * r, y: c - Math.cos(deg * Math.PI / 180) * r });
export const arc = (c: number, a: number, b: number, r: number) => { const p = polar(c, a, r), q = polar(c, b, r); return `M${p.x} ${p.y}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${q.x} ${q.y}`; };
