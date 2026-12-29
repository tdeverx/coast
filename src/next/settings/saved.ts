import { told } from '../notes/told';

/** The browser keeps posters and backdrops so that a page comes back fast. Only the server can tell it to let go of them. */
export async function letGoOfPictures() {
  const done = await fetch('/api/v1/settings/pictures', { method: 'DELETE' }).then(({ ok }) => ok, () => false);
  if (done) told.say({ icon: 'check', title: 'Saved pictures cleared', line: 'They load afresh from here on' }); else told.failed('Couldn’t clear the saved pictures');
}
