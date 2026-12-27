// How loud it plays is kept on the device, as a laptop and a television are not equally loud. Silence is not kept: nothing starts without a sound because of last time.
const KEY = 'coast:volume';

export function keptVolume(): number {
  try {
    const kept = Number(localStorage.getItem(KEY) ?? 1);
    return kept > 0 && kept <= 1 ? kept : 1;
  } catch { return 1; }
}
export function keepVolume(volume: number) {
  if (!(volume > 0 && volume <= 1)) return;
  try { localStorage.setItem(KEY, String(volume)); } catch { /* It holds until the page is left. */ }
}
