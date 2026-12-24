import { getContext, setContext } from 'svelte';
export type TabContext = {
  value: () => string | null;
  focusValue: () => string | null;
  disabled: () => boolean;
  activate: (value: string) => void;
  consumeClick: () => boolean;
};
const key = Symbol('coast-reference-tabbar');
export const provideTabBar = (context: TabContext) => setContext(key, context);
export const useTabBar = () => getContext<TabContext | undefined>(key);
