// What a press says, for the ideas where one answer goes for many.
import { answers } from './taste.svelte';
export const brushes = answers.map(({ value, label, icon }) => ({ value: String(value), label, icon }));
