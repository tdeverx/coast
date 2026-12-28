import { parseColor } from "../core/color";
import { MAX_MASK_STOPS, type ClipMask, type Rect } from "../protocol";
import { lengthOf, splitTop } from "./css";

function position(value: string, free: number, zoom: number): number | null {
  if (value === "left" || value === "top") return 0;
  if (value === "center") return free * 0.5;
  if (value === "right" || value === "bottom") return free;
  const n = lengthOf(value, free / zoom);
  return n === null ? null : n * zoom;
}

function direction(value: string, width: number, height: number): [number, number] | null {
  const angle = /^(-?[\d.]+)(deg|turn|rad|grad)$/.exec(value);
  if (angle) {
    const radians = Number(angle[1]) * (angle[2] === "deg" ? Math.PI / 180 :
      angle[2] === "turn" ? 2 * Math.PI : angle[2] === "grad" ? Math.PI / 200 : 1);
    return Number.isFinite(radians) ? [Math.sin(radians), -Math.cos(radians)] : null;
  }
  if (!/^to (?:left|right|top|bottom)(?: (?:left|right|top|bottom))?$/.test(value)) return null;
  const x = value.includes("right") ? 1 : value.includes("left") ? -1 : 0;
  const y = value.includes("bottom") ? 1 : value.includes("top") ? -1 : 0;
  // Corner keywords aim perpendicular to the diagonal between the two adjacent corners.
  const dx = x && y ? x * height : x;
  const dy = x && y ? y * width : y;
  const length = Math.hypot(dx, dy);
  return [dx / length, dy / length];
}

/** Single border-box alpha linear-gradient, with basic size/position and no tiling. */
export function resolveLinearMask(style: CSSStyleDeclaration, box: Rect, zoom: number):
  { rect: Rect; mask: ClipMask } | null {
  const image = style.maskImage || style.getPropertyValue("-webkit-mask-image");
  if (!image?.startsWith("linear-gradient(") || splitTop(image, ",").length !== 1) return null;
  if (style.maskMode && style.maskMode !== "alpha" && style.maskMode !== "match-source") return null;
  if (style.maskOrigin && style.maskOrigin !== "border-box") return null;
  // Coast: with `no-clip` it goes on past the box, as far as its own picture does.
  const past = style.maskClip === "no-clip";
  if (style.maskClip && style.maskClip !== "border-box" && !past) return null;
  if (style.maskComposite && style.maskComposite !== "add") return null;

  const [sizeX = "auto", sizeY = "auto", extra] = splitTop(style.maskSize || "auto", " ");
  if (extra) return null;
  const width = sizeX === "auto" ? box.width : lengthOf(sizeX, box.width / zoom);
  const height = sizeY === "auto" ? box.height : lengthOf(sizeY, box.height / zoom);
  if (width === null || height === null || width < 0 || height < 0) return null;
  const w = sizeX === "auto" ? width : width * zoom;
  const h = sizeY === "auto" ? height : height * zoom;
  const [posX = "0%", posY = "50%", third] = splitTop(style.maskPosition || "0% 0%", " ");
  if (third) return null;
  const onlyVertical = /^(top|bottom)$/.test(posX);
  const verticalFirst = onlyVertical || (posX === "center" && /^(left|right)$/.test(posY));
  const x = position(verticalFirst ? posY : posX, box.width - w, zoom);
  const y = position(verticalFirst ? posX : posY, box.height - h, zoom);
  if (x === null || y === null) return null;
  const fullBox = x === 0 && y === 0 && w === box.width && h === box.height;
  if (!fullBox && !/^no-repeat(?: no-repeat)?$/.test(style.maskRepeat)) return null;
  const left = past ? x : Math.max(0, x), top = past ? y : Math.max(0, y);
  const rect = { x: box.x + left, y: box.y + top,
    width: Math.max(0, (past ? x + w : Math.min(box.width, x + w)) - left),
    height: Math.max(0, (past ? y + h : Math.min(box.height, y + h)) - top) };
  if (!rect.width || !rect.height) return { rect, mask: { axis: [0, 0, 0], stops: [0, 0, 1, 0] } };

  const parts = splitTop(image.slice("linear-gradient(".length, -1), ",");
  const explicit = direction(parts[0] ?? "", w, h);
  if (explicit) parts.shift();
  const [dx, dy] = explicit ?? [0, 1];
  const length = Math.abs(dx) * w + Math.abs(dy) * h;
  const stops: { at: number | null; alpha: number }[] = [];
  for (const part of parts) {
    const [color, ...positions] = splitTop(part, " ");
    const rgba = color && parseColor(color === "currentcolor" ? style.color : color);
    if (!rgba || positions.length > 2) return null;  // Includes unsupported interpolation hints.
    if (!positions.length) stops.push({ at: null, alpha: rgba[3] });
    else for (const value of positions) {
      const px = lengthOf(value, length / zoom);
      if (px === null) return null;
      stops.push({ at: px * zoom / length, alpha: rgba[3] });
    }
  }
  if (stops.length < 2 || stops.length > MAX_MASK_STOPS) return null;
  stops[0]!.at ??= 0;
  stops[stops.length - 1]!.at ??= 1;
  let from = 0;
  for (let to = 1; to < stops.length; to++) {
    if (stops[to]!.at === null) continue;
    const start = stops[from]!.at!;
    const end = stops[to]!.at = Math.max(start, stops[to]!.at!);
    for (let i = from + 1; i < to; i++) stops[i]!.at = start + (end - start) * (i - from) / (to - from);
    from = to;
  }
  return { rect, mask: {
    axis: [dx / length, dy / length, 0.5 + (dx * (left - x - w / 2) + dy * (top - y - h / 2)) / length],
    stops: stops.flatMap(({ at, alpha }) => [at!, alpha]),
  } };
}
