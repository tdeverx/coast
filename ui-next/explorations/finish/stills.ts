// Pictures of the awards for small sizes, taken from the same models (art/make-stills.mjs).
const files = import.meta.glob('./art/*.webp', { eager: true, import: 'default', query: '?url' }) as Record<string, string>;
export const still = (id: string) => files[`./art/${id}.webp`] ?? '';
