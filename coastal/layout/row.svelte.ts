import { getContext, setContext } from 'svelte';

const key = Symbol('coast-row');
/** The cards that stand together, like those of a `Section`. While one is pointed at, the others step back. */
class Row {
  /** Which one that is. */
  at = $state<string>();
  point = (id: string, is: boolean) => { if (is) this.at = id; else if (this.at === id) this.at = undefined; };
}
export const provideRow = () => setContext(key, new Row());
/** Call it while the piece is being made. Outside a row there is nothing to know. */
export const useRow = () => getContext<Row | undefined>(key);
