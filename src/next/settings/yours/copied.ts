/** Puts words on the clipboard that are still being fetched. Some browsers only allow it in the press itself, so the copying starts at once and the words follow. */
export async function copied(words: Promise<string>) {
  const { clipboard } = navigator;
  if (typeof clipboard?.write === 'function' && typeof ClipboardItem !== 'undefined') {
    const text = words.then((value) => new Blob([value], { type: 'text/plain' }));
    void text.catch(() => {});
    const [found, written] = await Promise.allSettled([words, clipboard.write([new ClipboardItem({ 'text/plain': text })])]);
    // Why there are no words says more than that they were not written.
    if (found.status === 'rejected') throw found.reason;
    if (written.status === 'fulfilled') return;
  }
  const value = await words;
  if (!clipboard) throw new Error('This browser does not let Coast copy.');
  await clipboard.writeText(value);
}
