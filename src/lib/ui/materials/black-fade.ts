export const scrimStopCount = 13;

/** Sample the opacity curve more densely at the clear end of the scrim. */
export function scrimStops(count = scrimStopCount) {
  return Array.from({ length: count }, (_, index) => {
    const fraction = index / (count - 1);
    return { position: fraction ** 2 * 100, opacity: fraction ** 3 };
  });
}

export function scrimMaskStops(count = scrimStopCount, start = 0, end = 100) {
  return scrimStops(count).map(({ position, opacity }) => {
    const offset = start + (end - start) * position / 100;
    return `rgb(0 0 0 / ${opacity.toFixed(4)}) ${offset.toFixed(3)}%`;
  }).join(', ');
}

export function blackFadeGradient(edge: 'top' | 'bottom', colour = 'black', peak = 1) {
  const direction = edge === 'bottom' ? 'to bottom' : 'to top';
  const stops = scrimStops().map(({ position, opacity }) =>
    `${opacity === 0 ? 'transparent' : `color-mix(in srgb, ${colour} ${(opacity * peak * 100).toFixed(3)}%, transparent)`} ${position.toFixed(3)}%`);
  return `linear-gradient(${direction}, ${stops.join(', ')})`;
}
