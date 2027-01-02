// The pictures of a title as a row of its page, and all of them on a page of their own. What can be done with one is the same on both. No looks in here.
import { untrack } from 'svelte';
import type { GalleryData } from '#lib/media/gallery.js';
import { artworkHref, choosable } from '../artwork/choose';
import { change } from '#lib/ui/client.js';
import { Asked } from '../makers/asked.svelte';
import { told } from '../notes/told';
import type { Act, Fill, Hands, Spec } from '../page/sheet';
import { picturedTop, picturesIn, sorts, videosIn, type Picture, type Clips, type Sort, type Uses } from './gallery';

const order: Sort[] = ['scene', 'poster', 'logo'];
/** Everything here is made with the page. Only the asking waits until its row comes near. `whole`: whoever picks artwork for everyone also gets what Jellyfin has, which takes longer, so it joins what is there already. */
function from(of: () => string | undefined, hands: Hands, whole = false) {
  let asked = $state.raw<Asked<GalleryData>>(), more = $state.raw<Asked<GalleryData>>();
  const answer = $derived(more?.answer ?? asked?.answer), all = $derived(picturesIn(answer?.items ?? [])), own = $derived(answer?.targets.find((one) => one.id === of()));
  const ask = () => { const id = of(); if (!id) return; asked ??= new Asked<GalleryData>(`media/${id}/gallery`); if (whole && hands.can.titles) { more ??= new Asked<GalleryData>(`media/${id}/gallery?all=true`); void more.once(); } return asked.once(); };
  $effect(() => () => untrack(() => { asked?.stop(); more?.stop(); }));
  let busy = $state(false);
  async function send(body: object, icon: 'user' | 'image', title: string, one: Picture, line = own?.title) {
    if (busy) return;
    busy = true;
    try { await change(`media/${of()}/gallery`, { assetId: one.id, ...body }); told.say({ icon, title, line, art: one.art }); } catch (cause) { told.failed(one.name, cause); } finally { busy = false; }
  }
  const uses: Uses = {
    get busy() { return busy; }, get targets() { return hands.can.titles ? answer?.targets ?? [] : []; },
    avatar: (one) => void send({ action: 'avatar' }, 'user', 'New profile picture', one),
    background: (one) => void send({ action: 'background' }, 'image', 'New profile background', one),
    put: (one, target, slot) => void send({ action: 'shared', targetId: target.id, slot }, 'image', 'New picture for everyone', one, target.title),
  };
  return {
    get videos() { return videosIn(answer?.items ?? []); }, ask, get stage() { return asked?.stage ?? 'loading'; }, again: () => void asked?.load(), /** Something of Jellyfin's did not come. */ get lacks() { return more?.stage === 'failed' || !!more?.answer?.failures?.includes('Jellyfin'); }, get all() { return all; }, get own() { return own; }, get uses() { return hands.can.use ? uses : undefined; },
    of: (which?: string) => (which ? order.flatMap((sort) => all[sort]).find((one) => one.id === which) : undefined),
  };
}
export const galleryHref = (id: string) => `/media/${id}/pictures`;
/** The one row for the videos and the images of a title. `of`: which title, once that is known, and nothing when it has no images to show. `here`: what stands at the top. `own`: the videos in the library, which play right here. */
export function gallery(hands: Hands, of: () => string | undefined, here: () => string | undefined, onpick: (id: string) => void, own?: { ask: () => Promise<unknown> | undefined; readonly clips: Clips }) {
  const mine = from(of, hands);
  // The wide images, or else the first sort there is any of. All the others are behind its title.
  const sort = $derived(order.find((one) => mine.all[one].length) ?? 'scene');
  return {
    of: (which?: string) => mine.of(which),
    get row(): Spec { const id = of(); return { key: 'media', name: 'Media', as: 'pictures', clips: own?.clips.all.length ? own.clips : { all: mine.videos, onpick }, sort, href: id && galleryHref(id), ask: () => Promise.all([own?.ask(), mine.ask()]), pictures: mine.all[sort], here: here(), onpick, uses: mine.uses }; },
  };
}

/** All of them. One that is pressed comes up to the top, with what can be done with it as its buttons. */
export const pictured = (id: string): Fill => (hands) => {
  const mine = from(() => id, hands, true);
  $effect(() => untrack(() => void mine.ask()));
  let picked = $state<string>();
  const one = $derived(mine.of(picked)), own = $derived(mine.own), all = $derived(mine.all), first = $derived(all.scene[0]);
  const onpick = (which: string) => { picked = picked === which ? undefined : which; hands.up(); };
  const count = $derived(order.reduce((sum, sort) => sum + all[sort].length, 0));
  const top = $derived({ id, name: own?.title ?? '', art: first && [first.whole, first.art], note: `${count ? `${count} image${count > 1 ? 's' : ''}` : 'No images yet'}${mine.lacks ? ', some of Jellyfin’s are missing' : ''}` });
  const home = $derived(own?.kind === 'game' ? `/games/${id}` : own?.kind === 'album' || own?.kind === 'artist' ? `/music/work/${id}` : `/media/${id}`);
  const back = $derived<Act>(one ? { icon: 'close', label: 'Back to all images', onclick: () => { picked = undefined; } } : { icon: 'close', label: `Back to ${top.name}`, href: home });
  return {
    get name() { return own && `Images of ${own.title}`; }, get lives() { return own?.kind === 'artist' ? 'album' : own?.kind; },
    get waits() { return mine.stage === 'ready' ? undefined : { stage: mine.stage, what: 'title', again: mine.again }; },
    get top() { return [one ? picturedTop(top, one) : top]; },
    acts: () => {
      const { uses } = mine;
      if (!one && hands.can.titles && choosable(own?.kind)) return { main: [{ icon: 'image', label: 'Choose artwork', href: artworkHref(id) }], back };
      if (!one || !uses) return { back };
      return { main: [{ icon: 'image', label: 'Set as profile background', disabled: uses.busy, onclick: () => uses.background(one) }], more: [{ icon: 'user', label: 'Set as profile picture', disabled: uses.busy, onclick: () => uses.avatar(one) }], back };
    },
    get rows(): Spec[] { return order.map((sort) => ({ key: sort, name: sorts[sort].many, as: 'pictures', sort, pictures: all[sort], here: picked, onpick, uses: mine.uses, sized: hands.can.titles })); },
  };
};
