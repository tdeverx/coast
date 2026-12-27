import type { PaperTone } from './model.ts';
/** The paper of every book, unless someone chose another for the words of an e-book. */
export const plainPaper: PaperTone = Object.freeze({ paper: '#f1ecdf', edge: '#ece7d9', block: '#e3ddcf', lines: ['#d4cebf', '#e1dacb'] as [string, string] });
