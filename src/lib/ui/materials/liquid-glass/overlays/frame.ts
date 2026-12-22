import type { Rect } from "../vendor";

/** What a `position: fixed` element is laid out in: the window, or an ancestor that contains it. */
export interface FixedFrame {
  /** Its corner on screen, and how large one of its px is there. */
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  /** Its size in its own px. */
  readonly width: number;
  readonly height: number;
}

const set = (value: string | undefined) => !!value && value !== "none";

function containsFixed(style: CSSStyleDeclaration): boolean {
  return (
    set(style.transform) ||
    set(style.translate) ||
    set(style.rotate) ||
    set(style.scale) ||
    set(style.perspective) ||
    set(style.filter) ||
    set(style.getPropertyValue("backdrop-filter")) ||
    /transform|translate|rotate|scale|perspective|filter/.test(style.willChange ?? "") ||
    /paint|layout|strict|content/.test(style.contain ?? "")
  );
}

/** The ancestor that `position: fixed` in `node` is relative to. Null: the window. */
export function fixedContainer(node: Element): HTMLElement | null {
  for (let el = node.parentElement; el && el !== document.documentElement; el = el.parentElement)
    if (containsFixed(getComputedStyle(el))) return el;
  return null;
}

export function frameOf(container: HTMLElement | null): FixedFrame {
  if (!container) {
    const { clientWidth, clientHeight } = document.documentElement;
    return {
      x: 0,
      y: 0,
      scale: 1,
      width: clientWidth || window.innerWidth,
      height: clientHeight || window.innerHeight,
    };
  }
  const box = container.getBoundingClientRect();
  const scale = box.width / (container.offsetWidth || 1) || 1;
  return {
    x: box.left + container.clientLeft * scale,
    y: box.top + container.clientTop * scale,
    scale,
    width: container.clientWidth,
    height: container.clientHeight,
  };
}

/** A box on screen, in the frame's px. */
export function intoFrame(
  frame: FixedFrame,
  box: { left: number; top: number; width: number; height: number },
): Rect {
  return {
    x: (box.left - frame.x) / frame.scale,
    y: (box.top - frame.y) / frame.scale,
    width: box.width / frame.scale,
    height: box.height / frame.scale,
  };
}
