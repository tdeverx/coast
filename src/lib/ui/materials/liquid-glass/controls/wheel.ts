// Color wheel math and rasterization ported from unzoid/liquid-glass (MIT; see ../vendor/LICENSE).
export interface Hsv {
  h: number;
  s: number;
  v: number;
}

// HSV ramps each channel linearly across its 60° sector, which leaves a crease at every primary
// and secondary: bright spokes at yellow, cyan and magenta. The wheel eases each ramp instead,
// so hues blend without creases and every primary and secondary stays where HSV puts it.
const ease = (t: number) => t * t * (3 - 2 * t);
const unease = (y: number) => 0.5 - Math.sin(Math.asin(1 - 2 * y) / 3);
export const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
export const wrap = (h: number) => ((h % 360) + 360) % 360;

function wheelRgb(h: number, s: number, v: number): [number, number, number] {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return v - v * s * ease(Math.max(0, Math.min(k, 4 - k, 1)));
  };
  return [f(5), f(3), f(1)];
}

const hexPattern = /^#?([\da-f]{6})$/i;

export function hexToHsv(hex: string): Hsv | undefined {
  const match = hexPattern.exec(hex);
  if (!match?.[1]) return undefined;
  const n = Number.parseInt(match[1], 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  let sector = 0;
  if (d) {
    if (max === r) sector = ((g - b) / d + 6) % 6;
    else if (max === g) sector = (b - r) / d + 2;
    else sector = (r - g) / d + 4;
  }
  const whole = Math.floor(sector);
  return { h: (whole + unease(sector - whole)) * 60, s: max ? d / max : 0, v: max };
}

export function hsvToHex({ h, s, v }: Hsv): string {
  return `#${wheelRgb(h, s, v)
    .map((c) =>
      Math.round(c * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

/**
 * The wheel's pixels, drawn once per size: a gradient can't draw it (its stops crease and band
 * in eight bits). Dithered below one step so the soft blends don't band either.
 */
const WHEEL_CACHE_LIMIT = 16;
const wheels = new Map<number, Promise<string>>();
export function wheelImage(pixels: number): Promise<string> {
  let image = wheels.get(pixels);
  if (image) return image;
  if (wheels.size >= WHEEL_CACHE_LIMIT) {
    const oldest = wheels.entries().next().value;
    if (oldest) {
      wheels.delete(oldest[0]);
      oldest[1].then(
        (url) => URL.revokeObjectURL(url),
        () => undefined,
      );
    }
  }
  image = new Promise<string>((resolve, reject) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = pixels;
    const context = canvas.getContext("2d");
    if (!context) return reject(new Error("Canvas 2D is unavailable."));
    const data = context.createImageData(pixels, pixels);
    const radius = pixels / 2;
    let seed = 1;
    const noise = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647 - 0.5;
    };
    for (let y = 0; y < pixels; y += 1)
      for (let x = 0; x < pixels; x += 1) {
        const dx = x + 0.5 - radius;
        const dy = y + 0.5 - radius;
        const distance = Math.hypot(dx, dy);
        const coverage = clamp01(radius - distance + 0.5);
        if (!coverage) continue;
        const [r, g, b] = wheelRgb(
          wrap((Math.atan2(dy, dx) * 180) / Math.PI),
          Math.min(1, distance / radius),
          1,
        );
        const i = (y * pixels + x) * 4;
        data.data[i] = r * 255 + noise();
        data.data[i + 1] = g * 255 + noise();
        data.data[i + 2] = b * 255 + noise();
        data.data[i + 3] = coverage * 255;
      }
    context.putImageData(data, 0, 0);
    canvas.toBlob((blob) =>
      blob ? resolve(URL.createObjectURL(blob)) : reject(new Error("Wheel encoding failed.")),
    );
  });
  image.catch(() => wheels.delete(pixels));
  wheels.set(pixels, image);
  return image;
}

