/** One part of what `Bars` shows. */
export type Bar = {
  id: string;
  /** What a screen reader says of it: all there is to know. */
  label: string;
  /** What it was, as its picture. Without one it is only its shape. */
  art?: string;
  /** From 0 to 1: of the most, standing, or of all of them together, lying. */
  much: number;
  /** A letter or two over a standing one. */
  short?: string;
};
