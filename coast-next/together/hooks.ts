// What a page of one thing can ask for without knowing who answers: to say what you think of it, or to send it to someone. The app fills it in.
import type { Thing } from './data';
export const social: { review: (thing: Thing) => void; send: (thing: Thing) => void } = { review: () => {}, send: () => {} };
