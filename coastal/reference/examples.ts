import type { Component } from 'svelte';

/** What an example is given: the options to show it with, and where to say that someone changed one, like by pressing it. */
export type Shown = { options: any; change: (name: string, value: unknown) => void };
type Given = Record<string, unknown>;
export type About = {
  /** What it is shown with, next to whatever is being tried. */
  base?: Given;
  /** It places itself on a screen, so it gets one of its own. It then draws its own `Frame`. */
  screen?: true;
  /** As wide as there is room, like a line in a list, so it stands in columns. */
  wide?: true;
  /** What an option needs besides itself before there is anything to see. */
  with?: Record<string, Given>;
  /** Options that look the same either way here, so they are only among the controls. */
  same?: string[];
  /** The ends and the step of a number, so it can be slid. */
  range?: Record<string, [min: number, max: number, step: number]>;
  /** What the options alone do not show: things that only happen together, or content of another kind. */
  more?: { title: string; all: Record<string, Given> }[];
};
type Example = { default: Component<Shown>; about?: About };

const files = import.meta.glob('./examples/*.svelte', { eager: true }) as Record<string, Example>;
export const examples = Object.fromEntries(Object.entries(files).map(([path, example]) => [path.slice('./examples/'.length, -'.svelte'.length), example]));
