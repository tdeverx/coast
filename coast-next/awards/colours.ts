// The colours of a picture, a little stronger than they are, read once for each.
const known = new Map<string, Promise<string[]>>();
const strong = (r: number, g: number, b: number) => {
  const most = Math.max(r, g, b, 1), least = Math.min(r, g, b), mid = (most + least) / 2, by = 1.9, lift = Math.max(1, 150 / most);
  return `rgb(${[r, g, b].map((part) => Math.round(Math.min(255, Math.max(0, (mid + (part - mid) * by) * lift)))).join(' ')})`;
};
/** As many as asked, from left to right. */
export const colours = (src: string, many: number) => {
  const key = `${many} ${src}`;
  let read = known.get(key);
  if (!read) known.set(key, (read = new Promise((done) => {
    const picture = new Image();
    picture.onerror = () => done(Array.from({ length: many }, () => 'var(--ink)'));
    picture.onload = () => {
      const canvas = document.createElement('canvas'), pen = canvas.getContext('2d', { willReadFrequently: true })!;
      canvas.width = many; canvas.height = 3; pen.imageSmoothingQuality = 'high'; pen.drawImage(picture, 0, 0, many, 3);
      const { data } = pen.getImageData(0, 0, many, 3);
      done(Array.from({ length: many }, (_, i) => { const at = (many + i) * 4; return strong(data[at]!, data[at + 1]!, data[at + 2]!); }));
    };
    picture.src = src;
  })));
  return read;
};
