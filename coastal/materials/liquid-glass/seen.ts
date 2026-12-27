import { seen, type Plain } from '../materials';
import { bodyOf } from './plain';
import { resolveColor } from './vendor/core/color';
import type { SurfaceOptions } from './vendor';

/** The same body for the renderer, which draws it only into what the glass above it sees. How much of it there is stands on `node`. */
export function seenAs(plain: Plain, node: HTMLElement): SurfaceOptions {
  const { style } = node, much = (name: string) => { const own = style.getPropertyValue(name); return own ? Number(own) : 1; };
  return seen(plain, resolveColor(bodyOf(plain)!, node.ownerDocument.documentElement) ?? undefined, () => much('--plain-here') * much('--plain-part'));
}
