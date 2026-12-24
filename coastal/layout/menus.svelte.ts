import { getContext, setContext, untrack, type Snippet } from 'svelte';

type Spot = { x: number; y: number };
export type MenuEntry = {
  label: string;
  /** What is in it: `Cell`s, mostly. */
  cells: Snippet;
  /** What it stands next to, or where the pointer was. Read again when the screen changes. */
  from: () => DOMRect | Spot;
  /** Gets the keyboard back. */
  returns?: HTMLElement;
  /** It starts to go. */
  onclose?: () => void;
};
type Open = MenuEntry & { id: number; here: boolean };
type Menus = { open(entry: MenuEntry): () => void; readonly any: boolean; readonly last?: MenuEntry };

const MENUS = Symbol('coastal menus'), INSIDE = Symbol('coastal inside a menu');

/** For `Frame`: keeps what is open, so that a menu always stands in the menu layer, wherever it was opened. */
export function provideMenus() {
  const list = $state<Open[]>([]);
  let id = 0;
  const leave = (mine: number) => {
    const entry = list.find((one) => one.id === mine);
    if (!entry?.here) return;
    entry.here = false;
    entry.onclose?.();
  };
  setContext<Menus>(MENUS, {
    get any() { return list.some((one) => one.here); },
    get last() { return list.at(-1); },
    open(entry) {
      const mine = ++id;
      for (const one of list) leave(one.id);
      list.push({ ...entry, id: mine, here: true });
      return () => leave(mine);
    },
  });
  return { list, leave, gone: (mine: number) => { const at = list.findIndex((one) => one.id === mine); if (at >= 0) list.splice(at, 1); } };
}

/** Whether a menu is open, for what should wait until it is not. Call it while the piece is being made. */
export function useAnyMenu() {
  const menus = getContext<Menus | undefined>(MENUS);
  return () => !!menus?.any;
}

/** What should get the keyboard back after something opens now: what has it, or what opened the menu that has it, because a menu goes away. Call it while the piece is being made. */
export function useReturns() {
  const menus = getContext<Menus | undefined>(MENUS);
  return () => { const at = document.activeElement as HTMLElement | null; return (at?.closest('[role="menu"]') ? menus?.last?.returns : at) ?? undefined; };
}

/** What a `Cell` or a `Button` does inside a menu. */
export type InsideMenu = { enter(label: string, cells: Snippet): void; close(): void };
export const provideInside = (menu: InsideMenu) => setContext(INSIDE, menu);
export const useInside = () => getContext<InsideMenu | undefined>(INSIDE);

/** For what opens a menu. Inside a menu it goes one deeper instead. Call it while the piece is being made. */
export function useOpener(read: () => { label: string; menu?: Snippet; element?: HTMLElement; ontell?: (open: boolean) => void }) {
  const menus = getContext<Menus | undefined>(MENUS), inside = useInside();
  let shut = $state.raw<() => void>();
  // What opened it goes away, and the menu with it.
  $effect(() => () => untrack(() => shut)?.());
  return {
    get open() { return !!shut; },
    toggle(at?: Spot) {
      const { label, menu, element } = read();
      if (!menu || !element) return;
      if (inside) return inside.enter(label, menu);
      if (shut) return shut();
      // What is chosen in it can take away what opened it. It then stays where that was.
      let last = element.getBoundingClientRect();
      shut = menus?.open({ label, cells: menu, from: () => at ?? (element.isConnected ? (last = element.getBoundingClientRect()) : last), returns: element, onclose: () => { shut = undefined; } });
    },
  };
}
