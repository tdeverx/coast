import { onCard } from '../../../coastal/effects/loose';
import type { Ledge } from '../../../coastal/effects/weather';
import type { Falls } from './falls';
import { painter, roomOf, type Look, type Room } from './look';
import type { Pile } from './matter';

type Spot = { canvas: HTMLCanvasElement; wide: number; high: number; density: number; room: Room; x: number; y: number; at: number; bare: boolean; shown: Float32Array; cut?: HTMLElement };
/** The most that get a new picture at once, and after how many seconds one does: when what lies there has changed a little, and now and then for its glints. What changes a lot, like under a hand, does not wait. */
const TURNS = 2, SOON = 0.1, GLINTS = 0.4, LITTLE = 0.4, LOT = 2;

/** What cuts off a thing on the page above, like a row that moves sideways. The page itself does not: what is gone there is out of sight. */
function cuts(node: HTMLElement) {
  for (let at = node.parentElement; at && !at.dataset.layer; at = at.parentElement) if (getComputedStyle(at).overflowY !== 'visible' && (/hidden|clip/.test(getComputedStyle(at).overflowY) || at.scrollHeight <= at.clientHeight + 1)) return at;
}
/** By how much it looks different from its picture, at the most. */
function changed({ high }: Pile, { shown }: Spot) {
  if (high.length !== shown.length) return Infinity;
  let most = 0;
  for (let i = 0; i < high.length; i++) most = Math.max(most, Math.abs(high[i]! - shown[i]!));
  return most;
}

/**
 * What lies on the page, each on a picture that stands in the page with what it lies on, as the kit's own snow does (`coastal/effects/settled.ts`):
 * a finger scrolls the page before any script hears of it, and what is drawn on the screen would trail.
 */
export function standing(look: Look) {
  if (!look.lies) return;
  const press = new OffscreenCanvas(1, 1), gl = press.getContext('webgl2'), spots = new Map<HTMLElement, Spot>();
  if (!gl) return;
  let paint = painter(gl, look);
  const card = onCard(press as unknown as HTMLCanvasElement, gl, () => (paint = painter(gl, look)));
  const stand = (node: HTMLElement, pile: Pile): Spot => {
    const canvas = document.createElement('canvas'), { overflowX, overflowY } = getComputedStyle(node), glass = node.firstElementChild;
    canvas.setAttribute('data-lg-ignore', ''); canvas.setAttribute('data-settled', ''); canvas.setAttribute('aria-hidden', 'true'); canvas.className = 'coastal-settled';
    // In front of the glass that a pointer brings up on what it lies on.
    canvas.style.zIndex = '1';
    if (overflowX !== 'visible' || overflowY !== 'visible') node.after(canvas); else if (glass?.matches('[data-lg-canvas]')) glass.after(canvas); else node.prepend(canvas);
    return { canvas, wide: 0, high: 0, density: 0, room: roomOf(pile), x: 0, y: 0, at: -1, bare: true, shown: new Float32Array(0), cut: cuts(node) };
  };
  const leave = (node: HTMLElement, { canvas }: Spot) => { canvas.width = canvas.height = 0; canvas.remove(); spots.delete(node); };
  return {
    draw(falls: Falls, found: Iterable<{ node: HTMLElement; ledge: Ledge }>, density: number) {
      const gone = new Map(spots), now: { spot: Spot; pile: Pile; dx: number; dy: number }[] = [], piles = falls.piles!;
      // Read everything first and write after that, or the page is laid out again for each.
      for (const { node, ledge } of found) {
        const pile = piles.all.get(ledge), { box } = ledge;
        if (!pile || box.y < -falls.height / 2 || box.y > falls.height * 1.5 || box.x > falls.width * 1.5 || box.x + box.width < -falls.width / 2 || !(spots.has(node) || pile.high.some((lies) => lies > 0.12))) continue;
        gone.delete(node);
        let spot = spots.get(node);
        // Whatever drew the page anew may have thrown the picture out with the rest.
        if (spot && !spot.canvas.isConnected) { leave(node, spot); spot = undefined; }
        if (!spot) spots.set(node, (spot = stand(node, pile)));
        const at = spot.canvas.getBoundingClientRect(), by = spot.wide && at.width ? at.width / spot.wide : 1;
        // Lifted it is a little nearer to that for a moment, which does not count.
        if (spot.cut && Math.abs((ledge.by || 1) - 1) < 0.002) piles.free.set(ledge, Math.max(4, box.y - spot.cut.getBoundingClientRect().y - 2));
        now.push({ spot, pile, dx: (box.x - spot.room.side * by - at.x) / by, dy: (box.y - spot.room.over * by - at.y) / by });
      }
      for (const [node, spot] of gone) leave(node, spot);
      const move = (spot: Spot, dx: number, dy: number) => { spot.x += dx; spot.y += dy; spot.canvas.style.left = `${spot.x}px`; spot.canvas.style.top = `${spot.y}px`; };
      for (const { spot, dx, dy } of now) if (Math.abs(dx) > 0.05 || Math.abs(dy) > 0.05) move(spot, dx, dy);

      let turns = 0;
      const waits = now.map(({ spot, pile }) => { const by = changed(pile, spot), waited = falls.now - spot.at; return { spot, pile, late: spot.wide !== Math.ceil(pile.wide) + 2 * spot.room.side || spot.density !== density || by > LOT, due: by > LITTLE ? waited / SOON : waited / GLINTS }; });
      for (const { spot, pile, late } of waits.filter(({ late, due }) => late || due > 1).sort((a, b) => Number(b.late) - Number(a.late) || b.due - a.due)) {
        if (!late && ++turns > TURNS) break;
        const { canvas } = spot, room = roomOf(pile), wide = Math.ceil(pile.wide) + 2 * room.side, high = room.over + room.under, bare = !pile.high.some((lies) => lies > 0.12), w = Math.round(wide * density), h = Math.round(high * density);
        spot.at = falls.now; spot.shown = pile.high.slice();
        if (bare && spot.bare && spot.wide === wide && spot.density === density) continue;
        if (room.over !== spot.room.over) move(spot, 0, spot.room.over - room.over);
        if (spot.wide !== wide || spot.high !== high) { canvas.style.width = `${wide}px`; canvas.style.height = `${high}px`; }
        Object.assign(spot, { room, wide, high, density, bare });
        // The picture is handed over as it is, on the graphics card, and never read back.
        if (press.width !== w || press.height !== h) { press.width = w; press.height = h; }
        gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.BLEND);
        if (!bare) paint(pile, room, room.side, room.over, 1, [wide, high], 1, falls);
        canvas.getContext('bitmaprenderer')!.transferFromImageBitmap(press.transferToImageBitmap());
      }
    },
    stop() { for (const [node, spot] of spots) leave(node, spot); card.stop(); },
  };
}
