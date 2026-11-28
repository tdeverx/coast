export function canvas(size) {
  const surface = document.createElement('canvas');
  surface.width = surface.height = size;
  return surface;
}

async function loadImage(url) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

export async function decodeArtwork(blob) {
  const url = URL.createObjectURL(blob);
  try {
    return prepare(await loadImage(url));
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Normalise size and transparent padding once, independently of the coin.
export function prepare(image) {
  const size = Math.min(2048, Math.max(image.width, image.height));
  const source = canvas(size);
  const ctx = source.getContext('2d', { willReadFrequently: true });
  const scale = size / Math.max(image.width, image.height);
  ctx.drawImage(image, 0, 0, Math.max(1, image.width * scale), Math.max(1, image.height * scale));
  const rgba = ctx.getImageData(0, 0, size, size).data;
  let left = size, right = -1, top = size, bottom = -1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (rgba[(y * size + x) * 4 + 3] < 8) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < left) throw new Error('This image is fully transparent.');
  const w = right - left + 1, h = bottom - top + 1;
  const centreX = left + w / 2, centreY = top + h / 2;
  let empty = 0, radiusSquared = 0;
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const alpha = rgba[(y * size + x) * 4 + 3];
      if (alpha < 128) empty++;
      if (alpha < 8) continue;
      const dx = Math.abs(x + 0.5 - centreX) + 0.5;
      const dy = Math.abs(y + 0.5 - centreY) + 0.5;
      radiusSquared = Math.max(radiusSquared, dx * dx + dy * dy);
    }
  }
  const frame = canvas(Math.max(w, h));
  const fit = 0.95;
  frame.getContext('2d', { willReadFrequently: true }).drawImage(source, left, top, w, h, (frame.width - w * fit) / 2, (frame.height - h * fit) / 2, w * fit, h * fit);
  const transparent = empty > w * h * 0.015;
  // Logos use their circumscribed circle. Opaque art uses a centred cover crop.
  const fitFraction = 2 * Math.sqrt(radiusSquared) * fit / frame.width;
  return { frame, transparent, fitFraction, widthFraction: w * fit / frame.width, heightFraction: h * fit / frame.width, fillFraction: Math.min(w, h) * fit / frame.width };
}
