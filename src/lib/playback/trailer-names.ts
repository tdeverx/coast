/** What a trailer in a library is called is mostly the name of its file, so only what says something about it is kept: "Movie (2025)-trailer" is just "Trailer". */
export function trailerNames(files: readonly string[]): string[] {
  const names = files.map((file) => {
    const words = file.replace(/\.(mp4|m4v|mkv|mov|webm)$/i, '').replace(/[._]+/g, ' ').trim();
    // Everything up to the year is the title itself.
    const own = words.replace(/^.*?[([](?:19|20)\d\d[)\]]/, '').replace(/[[(][^\])]*[\])]/g, ' ').replace(/^[\s\-–:]+|[\s\-–:]+$/g, '').replace(/\s+/g, ' ');
    // "Something-trailer" is how a file says what it is, not a name.
    const named = /[-–]\s*trailer\s*\d*$/i.test(own) ? own.replace(/^.*[-–]\s*(?=trailer)/i, '') : own;
    const tidy = named.replace(/(trailer|teaser)(\d+)$/i, '$1 $2');
    return !named || /^\d+$/.test(named) ? 'Trailer' : tidy[0].toUpperCase() + tidy.slice(1);
  });
  // Two that are called the same are counted.
  const times = new Map<string, number>(), many = (name: string) => names.filter((one) => one === name).length > 1;
  return names.map((name) => { if (!many(name)) return name; const at = (times.get(name) ?? 0) + 1; times.set(name, at); return `${name} ${at}`; });
}
