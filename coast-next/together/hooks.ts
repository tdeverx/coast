// What a page of one thing can ask for without knowing who answers: to say something about it. The app fills it in.
import type { Thing } from './data';
export const social: { say: (thing: Thing) => void } = { say: () => {} };
