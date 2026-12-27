import { shimmerColour } from '../../src/lib/ui/artwork-colour';

/** The brightest colour of a picture that is more than a speck, picked the way Coast already does it. */
export async function accent(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  const canvas = new OffscreenCanvas(32, 32), context = canvas.getContext('2d')!;
  context.drawImage(image, 0, 0, 32, 32);
  return shimmerColour(context.getImageData(0, 0, 32, 32).data) ?? undefined;
}
