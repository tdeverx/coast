/** Lighter than this, white words on it need a dark behind them. A little later they need all of it. */
const FROM = 0.45, TO = 0.75;

/** How much dark words need on something this light, both from 0 to 1. */
export const darkFor = (light: number) => Math.min(1, Math.max(0, (light - FROM) / (TO - FROM)));

/** How light a picture is where words stand on it, at the foot of its left half: 0 is black, 1 is white. A picture that may not be read counts as white, so words can be read whatever it is. */
export async function lightUnder(src: string) {
  const image = new Image(), width = 16, height = 9;
  image.src = src;
  try {
    await image.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width, height }), at = canvas.getContext('2d', { willReadFrequently: true })!;
    at.drawImage(image, 0, image.naturalHeight / 2, image.naturalWidth / 2, image.naturalHeight / 2, 0, 0, width, height);
    const { data } = at.getImageData(0, 0, width, height);
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    return sum / (width * height * 255);
  } catch { return 1; }
}
