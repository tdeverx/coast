/**
 * Coast: what Firefox shows its pictures from, instead of an `ImageBitmap`. `transferToImageBitmap`
 * waits there until the card is done and then copies the whole canvas into memory and back, which was
 * half of all the page did. A WebGL canvas that is an element is drawn into a 2D canvas on the card,
 * without either. That copies all of it each time too, so it is drawn once, here, and every surface
 * takes its part from this. Where a browser doesn't draw its 2D canvases on the card this costs what
 * the bitmap did.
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
    context.globalCompositeOperation = "copy";
    context.drawImage(from, 0, 0);
    return sheet;
  };
}
