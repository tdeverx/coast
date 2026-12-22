// The cubic that glass.frag.glsl approximates in polar coordinates. Only the
// long sides of a horizontal capsule have room for the eased shoulder.
export function searchRingPath(width: number, height: number): string {
  const r = Math.min(width, height) / 2;
  if (r <= 0) return "";
  const s = Math.min(0.8125, width / (2 * r) - 1);
  const angle = (s * Math.PI) / 4;
  const reach = r * (1 + s);
  const x = r * (1 - Math.sin(angle));
  const y = r * (1 - Math.cos(angle));
  const tangent = r * (1 - Math.tan(angle / 2));
  const control = (reach + 2 * tangent) / 3;
  const arc = `A${r} ${r} 0 0 1`;
  return [
    `M${reach} 0 H${width - reach}`,
    `C${width - control} 0 ${width - tangent} 0 ${width - x} ${y}`,
    `${arc} ${width} ${r} V${height - r} ${arc} ${width - x} ${height - y}`,
    `C${width - tangent} ${height} ${width - control} ${height} ${width - reach} ${height}`,
    `H${reach} C${control} ${height} ${tangent} ${height} ${x} ${height - y}`,
    `${arc} 0 ${height - r} V${r} ${arc} ${x} ${y}`,
    `C${tangent} 0 ${control} 0 ${reach} 0 Z`,
  ].join(" ");
}

export function fitSearchRing(svg: SVGSVGElement, width: number, height: number) {
  const path = searchRingPath(width, height);
  if (svg.firstElementChild?.getAttribute("d") === path) return;
  // Keep the outside half of each stroke. The glow never washes over the glass.
  svg.style.clipPath = `path(evenodd, "M-12 -12 H${width + 12} V${height + 12} H-12 Z ${path}")`;
  for (const stroke of svg.children) stroke.setAttribute("d", path);
}
