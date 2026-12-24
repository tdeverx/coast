import { getContext, setContext } from 'svelte';

export interface Segments {
  value: string | null;
  roving: string | null;
  kind: 'tabs' | 'radio';
  disabled: boolean;
  select(value: string): void;
  consumeClick(): boolean;
}
const key = Symbol('coast-glass-segments');
export const provideSegments = (value: Segments) => setContext(key, value);
export const useSegments = () => getContext<Segments>(key);
