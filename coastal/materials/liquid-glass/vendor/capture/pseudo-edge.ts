import { parseColor } from "../core/color";
import type { Rgba } from "../protocol";
import { splitTop } from "./css";

type Insets = [number, number, number, number];

interface PseudoEdge {
  readonly widths: Insets;
  readonly color: Rgba;
  readonly opacity: number;
  readonly z: number;
}

const pxPattern = /^-?(?:\d*\.\d+|\d+\.?\d*)(?:px)?$/;

function length(value: string): number {
  return pxPattern.test(value) ? Number.parseFloat(value) : NaN;
}

function hardInsetStroke(value: string): { width: number; color: Rgba } | null {
  const layers = splitTop(value, ",");
  if (layers.length !== 1) return null;
  const tokens = splitTop(layers[0]!, " ");
  if (!tokens.includes("inset")) return null;
  const lengths: number[] = [];
  const colors: string[] = [];
  for (const token of tokens) {
    if (token === "inset") continue;
    const amount = length(token);
    if (Number.isFinite(amount)) lengths.push(amount);
    else colors.push(token);
  }
  if (lengths.length !== 4 || lengths.slice(0, 3).some((amount) => amount !== 0)) return null;
  const width = lengths[3]!;
  const color = parseColor(colors.join(" "));
  return width > 0 && color && color[3] > 0 ? { width, color } : null;
}

function fullBoxPseudo(style: CSSStyleDeclaration): boolean {
  if (style.content !== '""' && style.content !== "''") return false;
  if (style.display === "none" || style.visibility !== "visible" || style.position !== "absolute")
    return false;
  if ([style.top, style.right, style.bottom, style.left].some((value) => length(value) !== 0))
    return false;
  if (style.transform !== "none" || (style.translate && style.translate !== "none") ||
      (style.rotate && style.rotate !== "none") || (style.scale && style.scale !== "none"))
    return false;
  return true;
}

/**
 * A constrained generated edge, not general pseudo-element layout. Coast's MediaCard uses
 * this shape. The walker forwards overlay blending for these edge strokes; other blend
 * modes are not reconstructed.
 */
export function readPseudoEdge(style: CSSStyleDeclaration, zoom: number): PseudoEdge | null {
  if (!fullBoxPseudo(style)) return null;
  const opacity = Number.parseFloat(style.opacity);
  if (!(opacity > 0)) return null;
  const z = Number.parseInt(style.zIndex, 10) || 0;
  const inset = hardInsetStroke(style.boxShadow);
  const rawWidths = [style.borderTopWidth, style.borderRightWidth, style.borderBottomWidth, style.borderLeftWidth];
  const widths = rawWidths.map((value) => length(value) * zoom) as Insets;
  if (!widths.every((width) => width >= 0)) return null;
  const realBorder = widths.some((width) => width > 0);
  if (inset && !realBorder) {
    const width = inset.width * zoom;
    return { widths: [width, width, width, width], color: inset.color, opacity, z };
  }
  if (inset || !realBorder) return null;
  const styles = [style.borderTopStyle, style.borderRightStyle, style.borderBottomStyle, style.borderLeftStyle];
  const colors = [style.borderTopColor, style.borderRightColor, style.borderBottomColor, style.borderLeftColor];
  const edges = widths.map((width, index) => width > 0 ? index : -1).filter((index) => index >= 0);
  const colorText = colors[edges[0]!]!;
  if (edges.some((index) => styles[index] !== "solid" || colors[index] !== colorText)) return null;
  const color = parseColor(colorText);
  return color && color[3] > 0 ? { widths, color, opacity, z } : null;
}


/** Plain generated backdrop shade such as the Coast card's hover dimmer. */
export function readPseudoFill(style: CSSStyleDeclaration) {
  const mask = style.maskImage || style.getPropertyValue("-webkit-mask-image");
  if (!fullBoxPseudo(style) || (mask && mask !== "none") ||
      style.backgroundImage !== "none" || style.mixBlendMode !== "normal") return null;
  const opacity = Number.parseFloat(style.opacity);
  const color = parseColor(style.backgroundColor);
  if (!(opacity > 0) || !color || !(color[3] > 0)) return null;
  return { color, opacity, z: Number.parseInt(style.zIndex, 10) || 0 };
}
