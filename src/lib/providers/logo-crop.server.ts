import sharp from 'sharp';

export const logoCropVariant = 'logo-v1';
const maximumPixels = 4 * 1024 * 1024;
let active = 0;

function hasAlphaInLine(alpha: Uint8Array, start: number, end: number, stride: number) {
  for (let index = start; index < end; index += stride) {
    if (alpha[index]) return true;
  }
  return false;
}

/** Return undefined when busy so callers can serve the original without caching it as a crop. */
export async function trimLogo(bytes: Uint8Array): Promise<Uint8Array | undefined> {
  if (active >= 4) return;
  active++;
  try {
    const image = sharp(bytes, { limitInputPixels: maximumPixels });
    const { depth, format, hasAlpha, orientation, pages = 1 } = await image.metadata();
    if (!hasAlpha || depth !== 'uchar' || pages > 1 || (orientation && orientation !== 1) ||
        (format !== 'png' && format !== 'webp')) return bytes;

    const { data, info: { width, height } } = await image.clone().extractChannel('alpha').raw().toBuffer({ resolveWithObject: true });
    let top = 0;
    let bottom = height - 1;
    let left = 0;
    let right = width - 1;
    // Walk inward from the edges. Tight logos only need a perimeter check.
    while (top < height && !hasAlphaInLine(data, top * width, (top + 1) * width, 1)) top++;
    if (top === height) return bytes;
    while (bottom > top && !hasAlphaInLine(data, bottom * width, (bottom + 1) * width, 1)) bottom--;
    while (left < right && !hasAlphaInLine(data, top * width + left, (bottom + 1) * width + left, width)) left++;
    while (right > left && !hasAlphaInLine(data, top * width + right, (bottom + 1) * width + right, width)) right--;
    const croppedWidth = right - left + 1;
    const croppedHeight = bottom - top + 1;
    if (croppedWidth === width && croppedHeight === height) return bytes;
    const cropped = image.extract({ left, top, width: croppedWidth, height: croppedHeight });
    return await (format === 'png' ? cropped.png() : cropped.webp({ lossless: true })).toBuffer();
  } catch {
    return bytes;
  } finally {
    active--;
  }
}
