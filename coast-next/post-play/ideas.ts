// Every idea, by its number. Each file starts with its number and says its own name and what it is.
import type { Component } from 'svelte';
import type { Now } from './lib/now.svelte';

export type Idea = { no: number; name: string; says: string; group: string; idea: Component<{ now: Now }> };
const files = import.meta.glob('./ideas/*.svelte', { eager: true }) as Record<string, { default: Idea['idea']; idea: Omit<Idea, 'no' | 'idea'> }>;
export const ideas: Idea[] = Object.entries(files).map(([path, { default: idea, idea: about }]) => ({ no: Number(path.match(/(\d+)/)![1]), idea, ...about })).sort((a, b) => a.no - b.no);
