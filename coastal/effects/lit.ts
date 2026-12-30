import type { Box, Ledge } from './weather';

/** A light somewhere on the screen: how far it reaches, its colour, and how bright it is right now, from 0 to 1. */
export type Light = { x: number; y: number; reach: number; ink: string; bright: () => number };
/** The most things one light shows on. */
const MOST = 28;

const gap = (light: Light, { x, y, width, height }: Box) => Math.hypot(Math.max(x - light.x, 0, light.x - x - width), Math.max(y - light.y, 0, light.y - y - height));

/**
 * Light on the edges of what stands round it, glass or not. Each edge is one element that stands in the page with what it belongs to, so a
 * finger's scroll takes it along, and it is painted once: after that only its opacity changes, which costs next to nothing.
 */
export function lit() {
  const lights = new Map<Light, HTMLElement[]>();
  const leave = (light: Light) => { for (const edge of lights.get(light) ?? []) edge.remove(); lights.delete(light); };
  return {
    shine(light: Light, things: Iterable<readonly [HTMLElement, Ledge]>, screen: { width: number; height: number }) {
      const near = [...things].filter(([, { box, share, held }]) => share > 0.5 && !held && box.width && box.y < screen.height && box.y + box.height > 0 && box.x < screen.width && box.x + box.width > 0 && box.width < 0.8 * screen.width)
        .map(([node, ledge]) => ({ node, box: ledge.box, far: gap(light, ledge.box) })).filter(({ far }) => far < light.reach).sort((a, b) => a.far - b.far).slice(0, MOST);
      lights.set(light, near.map(({ node, box }) => {
        const edge = document.createElement('span'), { overflowX, borderRadius } = getComputedStyle(node), by = node.offsetWidth ? box.width / node.offsetWidth : 1;
        edge.className = 'coastal-lit'; edge.ariaHidden = 'true';
        // The glass never looks at it, and what the weather lands on is still the same.
        edge.setAttribute('data-lg-ignore', ''); edge.setAttribute('data-settled', '');
        edge.style.cssText = `border-radius:${borderRadius};opacity:0;background-image:radial-gradient(circle ${light.reach / by}px at ${(light.x - box.x) / by}px ${(light.y - box.y) / by}px, ${light.ink}, transparent)`;
        edge.style.setProperty('corner-shape', getComputedStyle(node).getPropertyValue('corner-shape'));
        if (overflowX === 'visible') node.append(edge);
        else { Object.assign(edge.style, { left: `${node.offsetLeft}px`, top: `${node.offsetTop}px`, width: `${node.offsetWidth}px`, height: `${node.offsetHeight}px` }); node.after(edge); }
        return edge;
      }));
    },
    step() {
      for (const [light, edges] of lights) {
        const bright = light.bright();
        if (bright <= 0) { leave(light); continue; }
        for (const edge of edges) edge.style.opacity = Math.min(1, 1.5 * bright).toFixed(3);
      }
    },
    stop() { for (const light of [...lights.keys()]) leave(light); },
  };
}
