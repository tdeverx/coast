import { getContext, setContext } from 'svelte';

/** What a `Cell` hands to the control that stands in it. */
export type Line = {
  /** The id of its label, so the control needs none of its own. */
  readonly id: string;
  readonly label: string;
  readonly disabled: boolean;
  readonly busy: boolean;
  /** A press anywhere on the line goes to this. Gives back how to let go again. */
  holds(press: () => void): () => void;
  /** Whether the control is looking something up, so the light passes through the label. */
  works(busy: boolean): void;
};
const LINE = Symbol('coastal line');
export const provideLine = (line: Line) => setContext(LINE, line);
export const useLine = () => getContext<Line | undefined>(LINE);

/** What `Cells` hands to every `Cell` in it. */
export type Lines = { readonly disabled: boolean };
const LINES = Symbol('coastal lines');
export const provideLines = (lines: Lines) => setContext(LINES, lines);
export const useLines = () => getContext<Lines | undefined>(LINES);
