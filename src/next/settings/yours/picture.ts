// A picture someone chose for themselves, as Coast takes it: a square one of 256, or a GIF as it is. The classic interface does the same.
const kinds = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'], size = 256;
const asText = (file: Blob) => new Promise<string>((done, fail) => { const reader = new FileReader(); reader.onload = () => done(String(reader.result)); reader.onerror = () => fail(new Error('Your browser could not read this picture.')); reader.readAsDataURL(file); });

export async function pictureOf(file: Blob): Promise<string> {
  if (!kinds.includes(file.type) || file.size > 5 * 1024 * 1024) throw new Error('Choose a PNG, JPEG, WebP or GIF smaller than 5 MB.');
  const image = new Image(), url = URL.createObjectURL(file);
  try {
    image.src = url;
    await image.decode();
    if (file.type === 'image/gif') return await asText(file);
    const canvas = document.createElement('canvas'), context = canvas.getContext('2d'), edge = Math.min(image.naturalWidth, image.naturalHeight);
    if (!context) throw new Error('Your browser could not read this picture.');
    canvas.width = canvas.height = size;
    context.drawImage(image, (image.naturalWidth - edge) / 2, (image.naturalHeight - edge) / 2, edge, edge, 0, 0, size, size);
    const made = canvas.toDataURL('image/webp', 0.85);
    if (made.length > 220_000) throw new Error('Choose a smaller picture.');
    return made;
  } catch (cause) { throw cause instanceof DOMException ? new Error('Your browser could not read this picture.') : cause; }
  finally { URL.revokeObjectURL(url); }
}
