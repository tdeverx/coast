import type { PressFrame } from "../vendor/motion/press";
import type { Rect } from "../vendor/protocol";
import type { Ahead } from "../vendor/scene/ios/forecast";

/**
 * The tools a toolbar button shares its piece of glass with, itself included. As on iOS, they
 * move as one: they grow together under a finger, and melt together into the button's menu.
 */
export interface ToolRun {
  readonly bar: HTMLElement;
  readonly tools: readonly HTMLElement[];
  /** The glass at rest, in the bar's px, and where each tool lies on it, in its own. */
  readonly rect: Rect;
  readonly places: readonly Rect[];
  /** The glass as it is pressed, in its own px, and the rest of that press on iOS. */
  readonly body: () => Rect | undefined;
  readonly ahead: () => Ahead<PressFrame> | undefined;
  /** Leave the glass and its tools to a menu, or take them back. */
  readonly give: (away: boolean) => void;
}

/** Set by each `GlassToolbar` for its element. */
export const toolRuns = new WeakMap<Element, (tool: HTMLElement) => ToolRun | null>();

export const runOf = (tool: HTMLElement | null): ToolRun | null => {
  const bar = tool?.closest("[data-lg-toolbar]");
  return (tool && bar && toolRuns.get(bar)?.(tool)) || null;
};

/** `rect`, in the px of `element`'s box, in the window's. */
export function inWindow(rect: Rect, element: HTMLElement): Rect {
  const box = element.getBoundingClientRect();
  const sx = box.width / (element.offsetWidth || 1);
  const sy = box.height / (element.offsetHeight || 1);
  return {
    x: box.left + rect.x * sx,
    y: box.top + rect.y * sy,
    width: rect.width * sx,
    height: rect.height * sy,
  };
}

/** What a symbol or a label gets from the styles around it. */
const inherited = [
  "width",
  "height",
  "color",
  "fill",
  "stroke",
  "strokeWidth",
  "font",
  "letterSpacing",
  "opacity",
  "display",
  "alignItems",
  "justifyContent",
  "gap",
  "padding",
  "borderRadius",
  "background",
  "boxSizing",
] as const;

function wear(copy: Element, original: Element) {
  const style = (copy as Partial<HTMLElement>).style;
  if (!style) return;
  const seen = getComputedStyle(original);
  for (const key of inherited) if (seen[key]) style[key] = seen[key];
  copy.removeAttribute("id");
}

/**
 * Fill `host`, a box as large as the run's glass, with pictures of its tools: the panel covers
 * the real ones as it melts with their glass.
 */
export function pictureTools(host: HTMLElement, run: ToolRun) {
  host.replaceChildren(
    ...run.tools.map((tool, n) => {
      const copy = host.ownerDocument.createElement("span");
      wear(copy, tool);
      for (const child of tool.childNodes) {
        const piece = child.cloneNode(true);
        copy.append(piece);
        if (!(piece instanceof Element) || !(child instanceof Element)) continue;
        wear(piece, child);
        const originals = child.querySelectorAll("*");
        piece.querySelectorAll("*").forEach((part, i) => {
          if (originals[i] && !originals[i].closest("svg")) wear(part, originals[i]);
          part.removeAttribute("id");
        });
      }
      const { style } = copy;
      style.position = "absolute";
      style.flex = "none";
      style.margin = "0";
      style.opacity = "1";
      style.left = `${run.places[n]!.x}px`;
      style.top = `${run.places[n]!.y}px`;
      return copy;
    }),
  );
}
