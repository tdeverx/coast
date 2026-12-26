/**
 * Coast: empty a part of a canvas for a new picture, so that Firefox keeps the canvas on the graphics card. It counts
 * what each canvas does and takes it off for good after ten pictures if more than two in three of those are pictures it
 * hasn't seen, which is all a canvas does that is only ever drawn on (with "copy" too). So there are a few dots with
 * each one, which the clearing takes away again. Every canvas a picture goes through in Firefox needs this.
 */
export function wipe(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number): void {
  for (let dot = 0; dot < 4; dot += 1) context.fillRect(x, y, 1, 1);
  context.clearRect(x, y, width, height);
}

/**
 * Coast: what Firefox, and Safari on a Mac, show their pictures from instead of an `ImageBitmap`. In Firefox
 * `transferToImageBitmap` waits until the card is done and then copies the whole canvas into memory and back,
 * which was half of all the page did. A WebGL canvas that is an element is drawn into a 2D canvas on the card,
 * without either. That copies all of it each time too, so it is drawn once, here, and every surface takes its
 * part from this. In Safari scrolling drew a tenth more pictures this way on an M4, and a quarter to a third more
 * on an M1. Where a browser doesn't draw its 2D canvases on the card this costs what the bitmap did.
 */
export function createSheet(from: HTMLCanvasElement): () => ImageBitmap {
  // Used again for the next picture, so letting go of one frees nothing.
  const sheet = Object.assign(document.createElement("canvas"), { close() {} });
  const context = sheet.getContext("2d");
  if (!context) throw new Error("A 2D canvas is not available for the direct renderer");
  return () => {
    // Even setting the size it has makes a new canvas.
    if (sheet.width !== from.width) sheet.width = from.width;
    if (sheet.height !== from.height) sheet.height = from.height;
    wipe(context, 0, 0, sheet.width, sheet.height);
    context.drawImage(from, 0, 0);
    return sheet;
  };
}
