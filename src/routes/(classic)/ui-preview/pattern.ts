export const patterns = [
  {id: 'stripes', label: 'Stripes'}, {id: 'diagonal', label: 'Diagonal stripes'},
  {id: 'grid', label: 'Grid'}, {id: 'dots', label: 'Dots'},
  {id: 'waves', label: 'Waves'}, {id: 'checks', label: 'Checkerboard'}
] as const;

export const gradients = [
  {id: 'diagonal', label: 'Diagonal'}, {id: 'horizontal', label: 'Horizontal'},
  {id: 'radial', label: 'Radial'}, {id: 'flat', label: 'None'}
] as const;

// Scene colours are deliberately darker than the editor's foreground and Glass highlights.
export const palettes = [
  {id: 'coast', label: 'Coast', base: '#121a28', glow: '#526485', edge: '#212b40', mark: '#c5d8ff'},
  {id: 'lagoon', label: 'Lagoon', base: '#0b202a', glow: '#266b70', edge: '#192e43', mark: '#9cebdc'},
  {id: 'orchid', label: 'Orchid', base: '#22172f', glow: '#725478', edge: '#36233e', mark: '#f2c6ed'},
  {id: 'ember', label: 'Ember', base: '#2f1d28', glow: '#865137', edge: '#382829', mark: '#ffd7ad'},
  {id: 'slate', label: 'Slate', base: '#17191f', glow: '#575e69', edge: '#262b32', mark: '#e0e4ec'}
] as const;

export type CanvasAppearance = {
  pattern: typeof patterns[number]['id'];
  gradient: typeof gradients[number]['id'];
  palette: typeof palettes[number]['id'];
  spacing: number;
};
export const defaultCanvas: CanvasAppearance = {pattern: 'dots', gradient: 'radial', palette: 'coast', spacing: 25};

export function paintPattern(canvas: HTMLCanvasElement, width: number, height: number, appearance: CanvasAppearance,
  density = Math.min(window.devicePixelRatio || 1, 2, 2048 / Math.max(width, height))) {
  const ctx = canvas.getContext('2d', {alpha: false});
  if (!ctx) return;
  const {pattern, gradient, spacing} = appearance;
  const palette = palettes.find(item => item.id === appearance.palette)!;
  const w = Math.max(1, Math.round(width * density)), h = Math.max(1, Math.round(height * density));
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  ctx.setTransform(w / width, 0, 0, h / height, 0, 0);

  if (gradient === 'flat') {
    ctx.fillStyle = palette.edge;
  } else {
    const wash = gradient === 'radial'
      ? ctx.createRadialGradient(width * 0.32, height * 0.35, 0, width * 0.32, height * 0.35, Math.max(width, height) * 0.8)
      : ctx.createLinearGradient(0, 0, width, gradient === 'diagonal' ? height : 0);
    wash.addColorStop(0, gradient === 'radial' ? palette.glow : palette.base);
    if (gradient !== 'radial') wash.addColorStop(0.52, palette.glow);
    wash.addColorStop(1, palette.edge);
    ctx.fillStyle = wash;
  }
  ctx.fillRect(0, 0, width, height);

  // Paint one seamless tile at the backing texture's density, then repeat it in CSS pixels.
  const tile = document.createElement('canvas');
  const side = Math.max(1, Math.round(density * spacing));
  tile.width = tile.height = side;
  const ink = tile.getContext('2d')!;
  ink.scale(side, side);
  ink.fillStyle = ink.strokeStyle = palette.mark;
  ink.lineWidth = 0.055;
  switch (pattern) {
    case 'stripes':
      ink.fillRect(0.84, 0, 0.16, 1);
      break;
    case 'diagonal':
      for (const offset of [-1, 0, 1]) {
        ink.moveTo(offset, 0);
        ink.lineTo(offset + 1, 1);
      }
      ink.lineWidth = 0.1;
      ink.stroke();
      break;
    case 'grid':
      ink.fillRect(0.47, 0, 0.06, 1);
      ink.fillRect(0, 0.47, 1, 0.06);
      break;
    case 'dots':
      ink.arc(0.5, 0.5, 0.095, 0, Math.PI * 2);
      ink.fill();
      break;
    case 'waves':
      // Match tangents at the left and right edges, including the width of the stroke.
      for (const offset of [-1, 0, 1]) {
        ink.moveTo(offset, 0.5);
        ink.bezierCurveTo(offset + 0.38, -0.22, offset + 0.62, 1.22, offset + 1, 0.5);
      }
      ink.stroke();
      break;
    case 'checks':
      ink.fillRect(0, 0, 0.5, 0.5);
      ink.fillRect(0.5, 0.5, 0.5, 0.5);
      break;
  }
  const repeat = ctx.createPattern(tile, 'repeat');
  if (!repeat) return;
  repeat.setTransform(new DOMMatrix().scale(spacing / side));
  ctx.fillStyle = repeat;
  ctx.globalAlpha = pattern === 'checks' ? 0.13 : 0.26;
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = 1;
}
