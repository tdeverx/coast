import { getContext, setContext, type Snippet } from 'svelte';

type DialogEntry = {
  /** Draws it, with everything it needs to come and go. */
  draw: Snippet;
  /** It is wanted. While it goes it is still drawn, and the page is already in reach again. */
  readonly here: boolean;
};
type Dialogs = { put(entry: DialogEntry): void; take(entry: DialogEntry): void; readonly top: DialogEntry | undefined };

const DIALOGS = Symbol('coastal dialogs');

/** For `Frame`: keeps what is open, so that a dialog always stands in the dialog layer, wherever it is written down. */
export function provideDialogs() {
  let list = $state.raw<DialogEntry[]>([]);
  const top = $derived(list.findLast((one) => one.here));
  setContext<Dialogs>(DIALOGS, {
    get top() { return top; },
    // One that is opened again while it goes, turns round where it is.
    put(entry) { if (!list.includes(entry)) list = [...list, entry]; },
    take(entry) { list = list.filter((one) => one !== entry); },
  });
  return { get list() { return list; }, get any() { return !!top; } };
}

export const useDialogs = () => getContext<Dialogs | undefined>(DIALOGS);
