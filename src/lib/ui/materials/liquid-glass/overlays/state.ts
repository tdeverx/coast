import { getContext, setContext } from 'svelte';
import type { Snippet } from 'svelte';
import type { HTMLAttributes, HTMLButtonAttributes, HTMLInputAttributes } from 'svelte/elements';
import type { Appearance, MaterialKind } from '../vendor';

export type FocusOnOpen = 'first' | 'last' | 'selected' | 'panel' | 'none';
export type Side = 'top' | 'right' | 'bottom' | 'left';
export type Align = 'start' | 'center' | 'end';
export type DialogRole = 'dialog' | 'alertdialog';
export type DialogActionVariant = 'secondary' | 'primary' | 'destructive';
export type DialogActionsDirection = 'horizontal' | 'vertical';
export type SelectSize = 'sm' | 'default';
export type Content = string | Snippet;
export type DivProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & { children?: Snippet };
export type ButtonProps = Omit<HTMLButtonAttributes, 'children'> & { children?: Snippet };
export type Finish = { material?: MaterialKind; tint?: string | null; appearance?: Appearance; adaptive?: boolean };

export type GlassMenuProps = {
  open?: boolean; defaultOpen?: boolean; onOpenChange?: (open: boolean) => void; children?: Snippet;
};
export type GlassDialogProps = GlassMenuProps & { role?: DialogRole; dismissible?: boolean };
export type GlassMenuPopupProps = DivProps & Finish & {
  side?: Side | 'auto'; align?: Align; offset?: number; alignOffset?: number;
  container?: HTMLElement | null; radius?: number; width?: number; maxHeight?: number;
};
export type GlassDialogPopupProps = DivProps & Finish & {
  container?: HTMLElement | null; radius?: number; placement?: 'center' | 'bottom';
  width?: number; backdrop?: boolean; contained?: boolean; autoFocus?: boolean;
};
export type GlassPopoverPopupProps = DivProps & Finish & {
  container?: HTMLElement | null; radius?: number; side?: Side | 'auto'; align?: Align;
  offset?: number; replaceTrigger?: boolean; arrow?: boolean; width?: number;
  maxHeight?: number; autoFocus?: boolean;
};
export type GlassSelectProps = GlassMenuProps & {
  value?: string | null; defaultValue?: string | null; onValueChange?: (value: string) => void;
  placeholder?: Content; disabled?: boolean; invalid?: boolean; required?: boolean;
  name?: string; autoComplete?: HTMLInputAttributes['autocomplete']; form?: string;
};

type Registration = { label: Content; icon?: Content };
export type SelectState = {
  readonly value: string | null;
  readonly option: Registration | undefined;
  readonly disabled: boolean; readonly invalid: boolean; readonly required: boolean;
  readonly placeholder: Content | undefined;
  register(value: string, item: Registration): () => void;
  choose(value: string): void;
};
export type OverlayState = {
  readonly id: string;
  readonly open: boolean;
  readonly dismissible: boolean;
  readonly dialogRole: DialogRole;
  readonly trigger: HTMLElement | null;
  readonly panel: HTMLElement | null;
  readonly focus: FocusOnOpen;
  readonly point: { x: number; y: number } | null;
  readonly parent: OverlayState | undefined;
  readonly presentation: 'stack' | 'side' | undefined;
  readonly activeChild: OverlayState | undefined;
  readonly dismissing: boolean;
  readonly swapped: boolean;
  readonly titleId: string | undefined;
  readonly descriptionId: string | undefined;
  setLabel(kind: 'title' | 'description', id: string): () => void;
  dismissChildren(): void;
  setChild(child?: OverlayState): void;
  setTrigger(node: HTMLElement | null): void;
  setPanel(node: HTMLElement | null): void;
  setOpen(open: boolean, focus?: FocusOnOpen | 'trigger', point?: { x: number; y: number }): void;
  closeAll(): void;
};

const overlayKey = Symbol('coast-glass-overlay');
const selectKey = Symbol('coast-glass-select');
export const provideOverlay = (value: OverlayState) => setContext(overlayKey, value);
export const readOverlay = () => getContext<OverlayState | undefined>(overlayKey);
export function requireOverlay() {
  const result = readOverlay();
  if (!result) throw new Error('Place this glass overlay part inside its root.');
  return result;
}
export const provideSelect = (value: SelectState) => setContext(selectKey, value);
export const readSelect = () => getContext<SelectState | undefined>(selectKey);

const submenuTriggers = new WeakMap<HTMLElement, OverlayState>();
export function setSubmenuTrigger(trigger: HTMLElement, overlay: OverlayState) {
  submenuTriggers.set(trigger, overlay);
  return () => { if (submenuTriggers.get(trigger) === overlay) submenuTriggers.delete(trigger); };
}
export const submenuOf = (trigger: HTMLElement) => submenuTriggers.get(trigger);

const stacks = new WeakMap<Document, OverlayState[]>();
export function pushOverlay(doc: Document, overlay: OverlayState) {
  const stack = stacks.get(doc) ?? [];
  stacks.set(doc, stack);
  stack.push(overlay);
  return () => {
    const index = stack.lastIndexOf(overlay);
    if (index >= 0) stack.splice(index, 1);
  };
}
export function topOverlay(doc: Document) {
  return stacks.get(doc)?.at(-1);
}

export function ownedOverlay(root: OverlayState, target: Node): boolean {
  let active: OverlayState | undefined = root;
  while (active) {
    if (active.panel?.contains(target) || active.trigger?.contains(target)) return true;
    active = active.activeChild;
  }
  return false;
}
