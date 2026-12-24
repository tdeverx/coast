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
};
const LINE = Symbol('coastal line');
export const provideLine = (line: Line) => setContext(LINE, line);
export const useLine = () => getContext<Line | undefined>(LINE);
