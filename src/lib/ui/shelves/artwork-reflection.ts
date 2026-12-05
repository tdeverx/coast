import { blackFadeGradient } from '../materials/black-fade.js';

const reflectionFade = blackFadeGradient('bottom', 'black', 0.56);
const blurPadding = 24;

export type ShelfReflectionLayer = {
  add: (canvas: HTMLCanvasElement, column: number) => () => void;
  destroy: () => void;
};

/** Share one viewport-sized blur across the cards nearest the segment. */
export function reflectShelfArtwork(rail: HTMLElement, heading: HTMLElement, viewport: HTMLElement, strip: HTMLElement): ShelfReflectionLayer | undefined {
  const segment = heading.querySelector<HTMLElement>('.filters .picker-container');
  if (!segment) return;
  viewport.style.setProperty('--shelf-reflection-fade', reflectionFade);
  const sources = new Map<HTMLCanvasElement, number>();
  let stride = 1;
  let lastWindowStart = -1;
  let windowWidth = 0;
  let columnWidth = 0;
  let columnGap = 0;
  let gutter = 0;

  function showInWindow(canvas: HTMLCanvasElement, column: number) {
    const left = gutter + (column - 1) * (columnWidth + columnGap);
    const visible = left + columnWidth + blurPadding >= lastWindowStart &&
      left - blurPadding <= lastWindowStart + windowWidth;
    if (visible && canvas.parentElement !== strip) strip.append(canvas);
    else if (!visible) canvas.remove();
  }

  function updateWindow(force = false) {
    // Keep one compositor transform in sync with the native shelf. Only swap
    // already-drawn canvases when the view crosses a buffered boundary.
    const offset = rail.scrollLeft;
    strip.style.transform = `translateX(${-offset}px)`;
    const start = Math.max(0, Math.floor(Math.abs(offset) / stride) * stride - blurPadding);
    if (start === lastWindowStart && !force) return;
    lastWindowStart = start;
    for (const [canvas, column] of sources) showInWindow(canvas, column);
  }
  const onscroll = () => updateWindow();

  const measure = () => {
    const bounds = rail.getBoundingClientRect();
    const pill = segment.getBoundingClientRect();
    if (!bounds.width || !pill.width || !pill.height) return;
    const host = viewport.offsetParent?.getBoundingClientRect();
    const style = getComputedStyle(rail);
    gutter = parseFloat(style.paddingInlineStart);
    columnGap = parseFloat(style.columnGap);
    columnWidth = rail.querySelector('[data-shelf-key]')?.getBoundingClientRect().width ?? 0;
    const artHeight = rail.querySelector<HTMLElement>('.media-card .art')?.offsetHeight ?? 0;

    viewport.style.setProperty('--shelf-reflection-height', `${pill.height}px`);
    viewport.style.setProperty('--shelf-reflection-seam', `${pill.bottom - (host?.top ?? 0)}px`);
    viewport.style.setProperty('--shelf-reflection-left', `${pill.left - bounds.left}px`);
    viewport.style.setProperty('--shelf-reflection-right', `${bounds.right - pill.right}px`);
    viewport.style.setProperty('--shelf-reflection-viewport', `${bounds.width}px`);
    viewport.style.setProperty('--shelf-reflection-gap', `${columnGap}px`);
    viewport.style.setProperty('--reflection-column-width', `${columnWidth}px`);
    if (columnWidth && artHeight) viewport.style.setProperty('--reflection-art-ratio', String(artHeight / columnWidth));
    stride = Math.max(1, Math.floor(bounds.width / 2));
    windowWidth = bounds.width + stride + 2 * blurPadding;
    updateWindow(true);
  };

  const observer = new ResizeObserver(measure);
  observer.observe(heading);
  observer.observe(segment);
  observer.observe(rail, { box: 'border-box' });
  rail.addEventListener('scroll', onscroll, { passive: true });
  measure();
  return {
    add(canvas, column) {
      sources.set(canvas, column);
      showInWindow(canvas, column);
      return () => {
        sources.delete(canvas);
        canvas.remove();
      };
    },
    destroy() {
      observer.disconnect();
      rail.removeEventListener('scroll', onscroll);
      for (const canvas of sources.keys()) canvas.remove();
      sources.clear();
    },
  };
}
