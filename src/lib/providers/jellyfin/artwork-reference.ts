/** Only accept an imported reference for the exact same-origin item and image type. */
export function jellyfinArtworkReference(path: string, stored: string | null) {
  if (!stored?.startsWith(path + '?')) return null;
  const params = new URLSearchParams(stored.slice(path.length + 1));
  const tag = params.get('tag'), index = params.get('index');
  if (!tag || tag.length > 100 || index === null || !/^\d{1,5}$/.test(index)) return null;
  return { tag, index: Number(index), url: `${path}?tag=${encodeURIComponent(tag)}&index=${Number(index)}` };
}
