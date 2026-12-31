// A link to someone's profile, for a chat somewhere else. Who may see what is on it stays as they set it.
import { profilePath } from '#lib/profile/url.js';
import { told } from '../notes/told';
import { copied } from '../settings/yours/copied';

/** `name`: what the page goes by. `title`: whose it is, unless it is your own. */
export async function copyProfile(name: string, title?: string) {
  try { await copied(Promise.resolve(`${location.origin}${profilePath(name)}`)); told.did('copied', { title }); }
  catch (cause) { told.say({ icon: 'warning', tone: 'danger', title: 'The link was not copied', line: cause instanceof Error ? cause.message : undefined }); }
}
