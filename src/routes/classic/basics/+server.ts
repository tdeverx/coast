import { error, redirect } from '@sveltejs/kit';
import { requireAdmin, updateUser } from '#lib/server/auth/index.js';
import { getConfig } from '#lib/server/config.js';
import { getSql } from '#lib/server/db/index.js';
import { AppError } from '#lib/server/security/errors.js';
import type { RequestHandler } from './$types';

// People and automations have their pages only in the new interface. Should that ever break, an admin still has to be
// able to let someone in, keep someone out and stop what runs by itself. So this page loads nothing: no script, no
// stylesheet, no component. The browser's own form controls are all it has, and that is on purpose.
const safe = (text: string) => text.replace(/[&<>"']/g, (sign) => `&#${sign.charCodeAt(0)};`);

export const GET: RequestHandler = async ({ locals, url }) => {
  if (!locals.user) redirect(303, '/login');
  const admin = requireAdmin(locals.user), db = getSql(), { automationsPaused, developerMode } = await getConfig();
  const people = await db<{ id: string; username: string; disabled: boolean; owner: boolean }[]>`select id, username, disabled, owner from users where id <> ${admin.id} order by lower(username) limit 500`;
  const choose = people.map(({ id, username, disabled, owner }) => `<option value="${id}">${safe(username)}${owner ? ' (owner)' : ''}${disabled ? ' (suspended)' : ''}</option>`).join('');
  const said = url.searchParams.get('said'), paused = automationsPaused !== '' || developerMode;
  const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="dark light"><title>Coast basics</title></head><body>
<h1>Coast basics</h1>
<p>The few things an admin must always be able to do, on a page that needs nothing else of Coast. <a href="/">Back to Coast</a></p>
${said ? `<p role="status"><strong>${safe(said)}</strong></p>` : ''}
<h2>Reset a password</h2>
<form method="post"><input type="hidden" name="do" value="password">
<p><label>Who <select name="who" required>${choose}</select></label></p>
<p><label>New password <input type="password" name="password" required minlength="8" autocomplete="new-password"></label></p>
<p><button>Set the password</button></p></form>
<h2>Suspend someone</h2>
<form method="post"><input type="hidden" name="do" value="suspend">
<p><label>Who <select name="who" required>${choose}</select></label></p>
<p><button name="to" value="on">Suspend</button> <button name="to" value="off">Let back in</button></p></form>
<h2>Automations</h2>
<p>${developerMode ? 'Developer mode is on, so nothing runs by itself.' : paused ? 'Everything is paused.' : 'Automations run.'}</p>
<form method="post"><input type="hidden" name="do" value="pause">
<p><button name="to" value="on">Pause all automations</button> <button name="to" value="off">Let them run again</button></p></form>
</body></html>`;
  return new Response(page, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store', 'Content-Security-Policy': "default-src 'none'; form-action 'self'; frame-ancestors 'none'" } });
};

export const POST: RequestHandler = async ({ locals, request }) => {
  const admin = requireAdmin(locals.user), form = await request.formData();
  const text = (name: string) => { const value = form.get(name); return typeof value === 'string' ? value : ''; };
  let said = 'Done.';
  try {
    if (text('do') === 'password') { await updateUser(admin, text('who'), { password: text('password') }); said = 'The password is set.'; }
    else if (text('do') === 'suspend') { await updateUser(admin, text('who'), { disabled: text('to') === 'on' }); said = text('to') === 'on' ? 'Suspended.' : 'Let back in.'; }
    else if (text('do') === 'pause') {
      const { pauseAutomations } = await import('#lib/server/automations/store.server.js');
      await pauseAutomations(admin, { on: text('to') === 'on' });
      said = text('to') === 'on' ? 'Everything is paused.' : 'Automations run again.';
    } else error(400, 'Unknown action.');
  } catch (cause) {
    if (cause instanceof AppError) said = cause.message;
    else if (cause && typeof cause === 'object' && 'issues' in cause) said = 'That was not accepted. A password needs to meet Coast’s rules.';
    else throw cause;
  }
  redirect(303, `/classic/basics?said=${encodeURIComponent(said)}`);
};
