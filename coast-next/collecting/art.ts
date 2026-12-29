// The painted pictures of this demo, made by `paint/`.
const files = import.meta.glob('./art/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
/** Undefined for a picture there is none of. */
export const maybe = (file: string) => files[`./art/${file}.webp`];
export const art = (file: string) => maybe(file)!;
