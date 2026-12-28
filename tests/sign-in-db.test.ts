import { afterAll, beforeAll, expect, test } from 'bun:test';
import type { Cookies } from '@sveltejs/kit';
import { closeDb, getSql } from '../src/lib/server/db';
import { authenticateSession, createFirstAdmin, hashPassword, hashToken, login, nameSession, randomToken, updatePassword, updateUser, type SessionUser, type Visitor } from '../src/lib/server/auth';
import { updateConfig } from '../src/lib/application/configuration.server';
import { handleSignIn } from '../src/lib/server/auth/sign-in.server';
import { handleSecurity } from '../src/lib/server/api/security.server';
import { person } from '../src/lib/server/auth/people.server';
import { clearSecondStep, facesOf } from '../src/lib/server/auth/security.server';
import { createInvite, previewInvite } from '../src/lib/server/auth/invites.server';
import { codeAt, stepAt } from '../src/lib/server/auth/totp';
import { mailSettings, refusal, saveMailSettings } from '../src/lib/server/mail/index.server';
import { pruneTransientRecords } from '../src/lib/server/storage/retention.server';
import { inbox } from '../src/lib/server/notifications';
import { AppError } from '../src/lib/server/security/errors';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip, password = 'A long password!', origin = 'https://coast.example';
const safari = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';

/** A mail server that keeps what it gets. */
type Letter = { to: string; text: string };
const letters: Letter[] = [];
const post = process.env.COAST_DB_TEST !== '1' ? undefined : Bun.listen<{ said: string; reading: boolean; to: string }>({ hostname: '127.0.0.1', port: 0, socket: {
  open(socket) { socket.data = { said: '', reading: false, to: '' }; socket.write('220 test\r\n'); },
  data(socket, bytes) {
    socket.data.said += bytes.toString();
    for (;;) {
      const end = socket.data.said.indexOf(socket.data.reading ? '\r\n.\r\n' : '\r\n');
      if (end < 0) return;
      const said = socket.data.said.slice(0, end);
      socket.data.said = socket.data.said.slice(end + (socket.data.reading ? 5 : 2));
      if (socket.data.reading) {
        const plain = said.split(/Content-Type: text\/plain/)[1] ?? said, encoded = /base64/i.test(plain.split('\r\n\r\n')[0]!), body = plain.split('\r\n\r\n').slice(1).join('\r\n\r\n').split(/\r\n--/)[0]!;
        const text = encoded ? Buffer.from(body, 'base64').toString() : Buffer.from(body.replace(/=\r\n/g, '').replace(/=([0-9A-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16))), 'latin1').toString();
        letters.push({ to: socket.data.to, text }); socket.data.reading = false; socket.write('250 ok\r\n');
      } else if (/^EHLO/i.test(said)) socket.write('250-test\r\n250 8BITMIME\r\n');
      else if (/^RCPT TO:<(.*)>/i.test(said)) { socket.data.to = /<(.*)>/.exec(said)![1]!; socket.write('250 ok\r\n'); }
      else if (/^DATA/i.test(said)) { socket.data.reading = true; socket.write('354 go\r\n'); }
      else if (/^QUIT/i.test(said)) { socket.write('221 bye\r\n'); socket.end(); }
      else socket.write('250 ok\r\n');
    }
  },
} });
async function letter(to: string): Promise<{ text: string; code: string; link: string }> {
  for (let i = 0; i < 200; i++) {
    const at = letters.findIndex((one) => one.to === to);
    if (at >= 0) { const [{ text }] = letters.splice(at, 1) as [Letter]; return { text, code: /^\d{6}$/m.exec(text)?.[0] ?? '', link: /#\w+=([A-Za-z0-9_-]{43})/.exec(text)?.[1] ?? '' }; }
    await Bun.sleep(10);
  }
  throw new Error(`No letter to ${to}`);
}
const quiet = async () => { await Bun.sleep(150); return letters.length; };

/** Someone at a browser: its cookies, its address, and what it asks the server. */
let addresses = 0;
class Browser {
  jar = new Map<string, string>();
  constructor(public agent = safari, public address = `10.0.${++addresses}.1`) {}
  get cookies() { return { get: (name: string) => this.jar.get(name), set: (name: string, value: string) => { this.jar.set(name, value); }, delete: (name: string) => { this.jar.delete(name); } } as unknown as Cookies; }
  get visitor(): Visitor { return { device: this.jar.get('coast_device')!, agent: this.agent, address: this.address }; }
  #event(path: string, method: string, body?: object) {
    const url = new URL(path, origin);
    return { cookies: this.cookies, url, getClientAddress: () => this.address, request: new Request(url, { method, headers: { 'user-agent': this.agent, 'content-type': 'application/json' }, ...body && { body: JSON.stringify(body) } }) };
  }
  async signIn(at: string, body?: object): Promise<any> { return (await handleSignIn(this.#event(`/api/v1/sign-in/${at}`, body ? 'POST' : 'GET', body) as never, at ? at.split('/') : [])).json(); }
  async who() { return authenticateSession(this.jar.get('coast_session')); }
  async own(at: string, body?: object, method = body ? 'POST' : 'GET'): Promise<any> {
    const session = await this.who();
    if (!session) throw new AppError(401, 'Signed out.');
    const home = session.home ?? { sessionId: session.sessionId!, ownerId: session.user.id, profileId: null, choosing: false, ownerVerified: true };
    return (await handleSecurity({ ...this.#event(`/api/v1/security/${at}`, method, body), locals: { user: session.user, home } } as never, at ? at.split('/') : [])).json();
  }
  async forget() { await getSql()`update sessions set proved_at = now() - interval '11 minutes' where token_hash = ${await hashToken(this.jar.get('coast_session')!)}`; }
}
/** A passkey on a chip that says yes to everything. */
class Chip {
  id = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url'); count = 0; keys?: CryptoKeyPair;
  constructor(public host = 'coast.example') {}
  async #data(attested?: Uint8Array) {
    const flags = 0x05 | (attested ? 0x40 : 0), count = Buffer.alloc(4); count.writeUInt32BE(++this.count);
    return Buffer.concat([new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(this.host))), Buffer.from([flags]), count, ...attested ? [attested] : []]);
  }
  #client = (type: string, challenge: string) => Buffer.from(JSON.stringify({ type, challenge, origin: `https://${this.host}`, crossOrigin: false }));
  async make({ challenge }: { challenge: string }) {
    this.keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']) as CryptoKeyPair;
    const raw = Buffer.from(await crypto.subtle.exportKey('raw', this.keys.publicKey)), id = Buffer.from(this.id, 'base64url');
    // COSE: {1: 2, 3: -7, -1: 1, -2: x, -3: y}
    const key = Buffer.concat([Buffer.from([0xa5, 1, 2, 3, 0x26, 0x20, 1, 0x21, 0x58, 32]), raw.subarray(1, 33), Buffer.from([0x22, 0x58, 32]), raw.subarray(33)]);
    const data = await this.#data(Buffer.concat([Buffer.alloc(16), Buffer.from([0, id.length]), id, key]));
    const text = (word: string) => Buffer.concat([Buffer.from([0x60 | word.length]), Buffer.from(word)]);
    const attestation = Buffer.concat([Buffer.from([0xa3]), text('fmt'), text('none'), text('attStmt'), Buffer.from([0xa0]), text('authData'), Buffer.from([0x59, data.length >> 8, data.length & 255]), data]);
    return { id: this.id, rawId: this.id, type: 'public-key', clientExtensionResults: {}, response: { clientDataJSON: this.#client('webauthn.create', challenge).toString('base64url'), attestationObject: attestation.toString('base64url'), transports: ['internal'] } };
  }
  async sign({ challenge }: { challenge: string }) {
    const data = await this.#data(), client = this.#client('webauthn.get', challenge);
    const raw = Buffer.from(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, this.keys!.privateKey, Buffer.concat([data, new Uint8Array(await crypto.subtle.digest('SHA-256', client))])));
    const whole = (part: Buffer) => { let at = 0; while (at < 31 && !part[at]) at++; const cut = part.subarray(at); return Buffer.concat([Buffer.from([2, cut.length + (cut[0]! >> 7), ...cut[0]! >> 7 ? [0] : []]), cut]); };
    const r = whole(raw.subarray(0, 32)), s = whole(raw.subarray(32));
    return { id: this.id, rawId: this.id, type: 'public-key', clientExtensionResults: {}, response: { clientDataJSON: client.toString('base64url'), authenticatorData: data.toString('base64url'), signature: Buffer.concat([Buffer.from([0x30, r.length + s.length]), r, s]).toString('base64url') } };
  }
}

let admin: SessionUser, hash: string;
async function someone(name: string, email: string | null = null): Promise<string> {
  const [row] = await getSql()<{ id: string }[]>`insert into users(username, password_hash, email) values(${name}, ${hash}, ${email}) returning id`;
  return row.id;
}
/** Someone with a confirmed address, signed in at a browser that is theirs. */
async function settled(name: string): Promise<{ id: string; at: Browser; email: string }> {
  const email = `${name}@example.com`, id = await someone(name), at = new Browser();
  await at.signIn('password', { username: name, password });
  const { token } = await at.own('email', { email });
  await at.own('email/confirm', { token, code: (await letter(email)).code });
  return { id, at, email };
}
beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  process.env.ORIGIN = origin;
  hash = await hashPassword(password);
  admin = (await createFirstAdmin({ username: 'admin', password })).user;
  await saveMailSettings({ ...admin, owner: true }, { host: '127.0.0.1', port: post!.port, security: 'none', from: 'coast@example.com', to: 'admin@example.com', username: 'coast', password: 'secret' }).catch(() => {});
  letters.length = 0;
  await getSql()`insert into system_settings(key, value) values('mail', ${{ host: '127.0.0.1', port: post!.port, security: 'none', username: '', password: null, from: 'coast@example.com' }}::jsonb) on conflict(key) do update set value = excluded.value`;
});
afterAll(async () => { post?.stop(true); if (process.env.COAST_DB_TEST === '1') await closeDb(); });

run('accounts and sign-ins from before go on working, and nobody is told about their own browser', async () => {
  const id = await someone('early'), user = { id, username: 'early', email: null, role: 'user' as const, settings: {} };
  const token = randomToken();
  // As the version before wrote it.
  await getSql()`insert into sessions(user_id, token_hash, expires_at, last_seen_at) values(${id}, ${await hashToken(token)}, now() + interval '1 day', now())`;
  const session = await authenticateSession(token);
  expect(session).toMatchObject({ user: { id }, unnamed: true });
  const browser = new Browser(); browser.jar.set('coast_device', randomToken()); browser.jar.set('coast_session', token);
  await Promise.all([nameSession(session!, browser.visitor), nameSession(session!, browser.visitor)]);
  expect((await authenticateSession(token))!.unnamed).toBeUndefined();
  const { security } = await browser.own('');
  expect(security).toMatchObject({ password: { has: true, mustChange: false }, provedUntil: null, ways: 1, twice: false, devices: [{ name: 'Safari on Mac', here: true, strange: false }] });
  expect((await login({ username: 'early', password }, 'early')).user.id).toBe(id);
  expect((await inbox(user)).length).toBe(0);
});

run('a sign-in from a new browser is told, and the one who is there says whether it was them', async () => {
  const { id, at, email } = await settled('ada'), other = new Browser('Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0');
  await other.signIn('password', { username: email, password });
  expect((await letter(email)).text).toContain('Firefox on Linux');
  const note = async () => (await inbox({ id, username: 'ada', email: null, role: 'user', settings: {} })).filter((one) => one.kind === 'sign-in');
  expect(await note()).toMatchObject([{ title: 'New sign-in', locked: true }]);
  const strange = (await at.own('')).security.devices.find((device: { strange: boolean }) => device.strange);
  // The one that is asked about has no say in it, whichever way.
  await expect(other.own(`devices/${strange.id}/settle`, { mine: true })).rejects.toMatchObject({ code: 'strange_device' });
  const said = await at.own(`devices/${strange.id}/settle`, { mine: true });
  expect(said.changePassword).toBe(false);
  expect(await note()).toEqual([]);
  // Back in the same browser is nothing new.
  await other.signIn('password', { username: 'ada', password });
  expect(await note()).toEqual([]); expect(await quiet()).toBe(0);
});

run('“not me” signs it out at once, and the password they know opens nothing new until it is changed', async () => {
  const { at, email } = await settled('bea'), thief = new Browser();
  await thief.signIn('password', { username: 'bea', password }); await letter(email);
  const strange = (await at.own('')).security.devices.find((device: { strange: boolean }) => device.strange);
  expect((await at.own(`devices/${strange.id}/settle`, { mine: false })).changePassword).toBe(true);
  expect(await thief.who()).toBeNull();
  await expect(thief.signIn('password', { username: 'bea', password })).rejects.toMatchObject({ code: 'password_known' });
  await expect(login({ username: 'bea', password }, 'bea-elsewhere')).rejects.toMatchObject({ code: 'password_known' });
  // The browser that was theirs before still takes it, or they would be shut out themselves.
  await at.signIn('password', { username: 'bea', password });
  expect((await at.own('')).security.password.mustChange).toBe(true);
  await at.own('password', { password: 'Another password!' });
  expect((await at.own('')).security.password.mustChange).toBe(false);
  await letter(email);
  expect(await thief.signIn('password', { username: 'bea', password: 'Another password!' })).toMatchObject({ to: '/for-you' });
  await letter(email);
});

run('big changes ask who it is, and forget it after ten minutes', async () => {
  const { at, id } = await settled('cleo');
  await at.forget();
  for (const [path, body] of [['password', { password: 'Another password!' }], ['app', {}], ['passkeys', {}], ['email', { email: 'x@example.com' }], ['switches', { byMail: false }], ['codes', {}]] as const)
    await expect(at.own(path, body)).rejects.toMatchObject({ code: 'proof_required' });
  await expect(at.own('prove/password', { password: 'wrong' })).rejects.toMatchObject({ code: 'password_incorrect' });
  await at.own('prove/password', { password });
  expect((await at.own('')).security.provedUntil).not.toBeNull();
  await at.forget();
  const { token } = await at.own('prove/email', {}), { code } = await letter('cleo@example.com');
  // A code belongs to the sign-in that asked for it.
  const other = new Browser(); await other.signIn('password', { username: 'cleo', password }); await letter('cleo@example.com');
  await expect(other.own('prove/email/code', { token, code })).rejects.toMatchObject({ code: 'code_wrong' });
  await at.own('prove/email/code', { token, code });
  await at.own('switches', { byMail: false });
  // Someone else's profile open in this browser is not proved by the owner's answer.
  await getSql()`update sessions set proved_by = ${admin.id} where user_id = ${id}`;
  await expect(at.own('switches', { byMail: true })).rejects.toMatchObject({ code: 'proof_required' });
});

run('an authenticator app is asked for after a password everywhere, once per code, with recovery codes behind it', async () => {
  const { at, id, email } = await settled('dora');
  const { token, secret } = await at.own('app', {});
  await expect(at.own('app/confirm', { token, code: '000000' })).rejects.toMatchObject({ code: 'code_wrong' });
  const now = stepAt(), { codes, security } = await at.own('app/confirm', { token, code: codeAt(secret, now - 1) });
  expect(codes).toHaveLength(10); expect(new Set(codes).size).toBe(10); expect(security).toMatchObject({ app: true, twice: true, codes: 10 });
  const [kept] = await getSql()`select app_secret from account_security where user_id = ${id}`;
  expect(kept.app_secret).not.toContain(secret);
  // No way in with a password alone, also not through the older doors.
  await expect(login({ username: 'dora', password }, 'dora')).rejects.toMatchObject({ code: 'second_step_required' });
  const back = new Browser(), asked = await back.signIn('password', { username: 'dora', password });
  expect(asked.step.ways).toEqual(['app', 'recovery']); expect(back.jar.has('coast_session')).toBe(false);
  await expect(back.signIn('step', { token: asked.step.token, way: 'email', code: '123456' })).rejects.toMatchObject({ code: 'code_wrong' });
  await expect(back.signIn('step', { token: asked.step.token, way: 'app', code: codeAt(secret, now - 1) })).rejects.toMatchObject({ code: 'code_wrong' });
  expect(await back.signIn('step', { token: asked.step.token, way: 'app', code: codeAt(secret, now) })).toMatchObject({ to: '/for-you' });
  expect((await back.who())!.user.id).toBe(id); await letter(email);
  await expect(back.signIn('step', { token: asked.step.token, way: 'app', code: codeAt(secret, now + 1) })).rejects.toMatchObject({ code: 'challenge_over' });
  const lost = new Browser(), again = await lost.signIn('password', { username: 'dora', password });
  await lost.signIn('step', { token: again.step.token, way: 'recovery', code: codes[3].toLowerCase() }); await letter(email);
  const twice = await lost.signIn('password', { username: 'dora', password });
  await expect(lost.signIn('step', { token: twice.step.token, way: 'recovery', code: codes[3] })).rejects.toMatchObject({ code: 'code_wrong' });
  expect((await at.own('')).security.codes).toBe(9);
  await at.own('app/remove', {});
  expect((await at.own('')).security).toMatchObject({ app: false, twice: false, codes: 0 });
  expect(await new Browser().signIn('password', { username: 'dora', password })).toMatchObject({ to: '/for-you' }); await letter(email);
});

run('a question takes five wrong answers, also when they come all at once', async () => {
  const { at, email } = await settled('eve');
  await at.own('switches', { mailStep: true });
  const back = new Browser(), { step } = await back.signIn('password', { username: 'eve', password });
  expect(step.ways).toEqual(['email', 'recovery']);
  await back.signIn('step/send', { token: step.token });
  const { code } = await letter(email), other = code === '111111' ? '222222' : '111111';
  const tries = await Promise.allSettled(Array.from({ length: 9 }, () => back.signIn('step', { token: step.token, way: 'email', code: other })));
  expect(tries.filter((one) => one.status === 'rejected' && one.reason.code === 'code_wrong')).toHaveLength(5);
  await expect(back.signIn('step', { token: step.token, way: 'email', code })).rejects.toMatchObject({ code: 'challenge_over' });
  await expect(back.signIn('step/send', { token: step.token })).rejects.toMatchObject({ code: 'challenge_over' });
});

run('a code or link by email opens the account, once, and never says who has one', async () => {
  const { id, email } = await settled('fay'), back = new Browser();
  const asked = await back.signIn('email', { to: 'fay' }), first = await letter(email);
  expect(first.text).toContain(`${origin}/login#link=`);
  // The code alone is worth nothing in another browser.
  const none = await new Browser().signIn('email', { to: 'nobody-here' });
  expect(Object.keys(none)).toEqual(Object.keys(asked)); expect(await quiet()).toBe(0);
  await expect(new Browser().signIn('email/code', { token: none.token, code: first.code })).rejects.toMatchObject({ code: 'code_wrong' });
  const both = await Promise.allSettled([back.signIn('email/code', { token: asked.token, code: first.code }), back.signIn('email/code', { token: asked.token, code: first.code })]);
  expect(both.filter((one) => one.status === 'fulfilled')).toHaveLength(1);
  expect((await back.who())!.user.id).toBe(id); await letter(email);
  await expect(back.signIn('email/link', { link: first.link })).rejects.toMatchObject({ code: 'challenge_over' });
  await back.signIn('email', { to: email.toUpperCase() });
  const { link } = await letter(email), phone = new Browser();
  expect(await phone.signIn('email/link', { link, next: '//evil.example/x' })).toMatchObject({ to: '/for-you' });
  expect((await phone.who())!.user.id).toBe(id); await letter(email);
});

run('an address opens an account only while it is the confirmed one', async () => {
  const { at, id, email } = await settled('gus'), browser = new Browser();
  const { token } = await browser.signIn('email', { to: 'gus' }), { code } = await letter(email);
  const change = await at.own('email', { email: 'new@example.com' }), fresh = await letter('new@example.com');
  // Until the new one is confirmed the old one stays.
  expect((await at.own('')).security).toMatchObject({ email, confirmed: true });
  await at.own('email/confirm', { token: change.token, code: fresh.code });
  expect((await letter(email)).text).toContain('no longer come here');
  await expect(browser.signIn('email/code', { token, code })).rejects.toMatchObject({ code: 'challenge_over' });
  const other = await settled('hal');
  const taken = await other.at.own('email', { email: 'new@example.com' });
  await expect(other.at.own('email/confirm', { token: taken.token, code: (await letter('new@example.com')).code })).rejects.toMatchObject({ code: 'email_taken' });
  // An admin who types another address does not make it one that lets anyone in.
  await updateUser(admin, id, { email: 'typed@example.com' });
  expect((await at.own('')).security).toMatchObject({ email: 'typed@example.com', confirmed: false, byMail: false });
  await browser.signIn('email', { to: 'typed@example.com' }); await browser.signIn('email', { to: 'new@example.com' });
  expect(await quiet()).toBe(0);
  await other.at.own('email/confirm', { link: (await (async () => { await other.at.own('email', { email: 'new@example.com' }); return letter('new@example.com'); })()).link });
  await letter('hal@example.com');
});

run('a passkey opens the account by itself, belongs to one address, and can be the only way in', async () => {
  const { at, id, email } = await settled('ida'), chip = new Chip();
  const making = await at.own('passkeys', {});
  expect(making.options).toMatchObject({ rp: { id: 'coast.example' }, authenticatorSelection: { residentKey: 'required', userVerification: 'required' } });
  const made = await at.own('passkeys/answer', { token: making.token, response: await chip.make(making.options) });
  expect(made.security.passkeys).toMatchObject([{ name: 'Safari on Mac', host: 'coast.example', lastUsedAt: null }]);
  await at.own('app', {});
  const phone = new Browser(), asked = await phone.signIn('passkey', {}), signed = await chip.sign(asked.options);
  expect(asked.options.allowCredentials ?? []).toEqual([]);
  await expect(phone.signIn('passkey/answer', { token: asked.token, response: { ...signed, response: { ...signed.response, signature: (await chip.sign({ challenge: 'AAAA' })).response.signature } } })).rejects.toMatchObject({ code: 'passkey_wrong' });
  expect(await phone.signIn('passkey/answer', { token: asked.token, response: await chip.sign(asked.options) })).toMatchObject({ to: '/for-you' });
  expect((await phone.who())!.user.id).toBe(id); await letter(email);
  // The same answer again, and one for another address, are worth nothing.
  await expect(phone.signIn('passkey/answer', { token: asked.token, response: signed })).rejects.toMatchObject({ code: 'challenge_over' });
  const elsewhere = await phone.signIn('passkey', {}); chip.host = 'evil.example';
  await expect(phone.signIn('passkey/answer', { token: elsewhere.token, response: await chip.sign(elsewhere.options) })).rejects.toMatchObject({ code: 'passkey_wrong' });
  chip.host = 'coast.example';
  await at.forget();
  const proof = await at.own('prove/passkey', {});
  await at.own('prove/passkey/answer', { token: proof.token, response: await chip.sign(proof.options) });
  // The last way in stays.
  await getSql()`update account_security set has_password = false where user_id = ${id}`;
  await at.own('switches', { byMail: false });
  const [key] = (await at.own('')).security.passkeys;
  await expect(at.own(`passkeys/${key.id}`, undefined, 'DELETE')).rejects.toMatchObject({ code: 'last_way_in' });
  await at.own('switches', { byMail: true });
  expect((await at.own(`passkeys/${key.id}`, {}, 'DELETE')).security.passkeys).toEqual([]);
});

run('a new password stays signed in here and nowhere else', async () => {
  const { at, id, email } = await settled('jon'), other = new Browser();
  await other.signIn('password', { username: 'jon', password }); await letter(email);
  await getSql()`insert into api_tokens(user_id, name, token_hash, scopes) values(${id}, 'x', ${await hashToken(randomToken())}, '[]'::jsonb)`.catch(() => {});
  await at.own('password', { password: 'Another password!' }); await letter(email);
  expect(await other.who()).toBeNull(); expect((await at.who())!.user.id).toBe(id);
  const [open] = await getSql()`select count(*)::int as n from api_tokens where user_id = ${id} and revoked_at is null`;
  expect(open.n).toBe(0);
  await expect(login({ username: 'jon', password }, 'jon')).rejects.toMatchObject({ status: 401 });
  await updatePassword((await at.who())!.user, 'Another password!', password);
  expect(await at.who()).toBeNull();
});

run('devices can be signed out one by one or all but this one, and only your own', async () => {
  const { at, id, email } = await settled('kit'), one = new Browser(), two = new Browser();
  for (const browser of [one, two]) { await browser.signIn('password', { username: 'kit', password }); await letter(email); }
  const stranger = await settled('lou'), theirs = (await stranger.at.own('')).security.devices[0];
  await at.own(`devices/${theirs.id}`, {}, 'DELETE');
  expect(await stranger.at.who()).not.toBeNull();
  const mine = (await at.own('')).security.devices;
  expect(mine).toHaveLength(3); expect(mine[0].here).toBe(true);
  await expect(at.own(`devices/${mine[0].id}`, {}, 'DELETE')).rejects.toMatchObject({ status: 400 });
  await at.own(`devices/${mine[1].id}`, {}, 'DELETE');
  expect([await one.who(), await two.who()].filter(Boolean)).toHaveLength(1);
  const left = (await at.own('devices/others', {})).security.devices;
  expect(left.map((device: { live: boolean }) => device.live)).toEqual([true, false, false]);
  expect((await at.own(`devices/${left[2].id}`, {}, 'DELETE')).security.devices).toHaveLength(2);
  // This browser knows them again, and only them.
  expect([...await facesOf(at.visitor)]).toMatchObject([{ username: 'kit' }]);
  await getSql()`update users set disabled = true where id = ${id}`;
  expect([...await facesOf(at.visitor)]).toEqual([]);
  expect((await new Browser().signIn('')).faces).toEqual([]);
});

run('the code on the ticket in an email joins like its link, and only so many are tried', async () => {
  await updateConfig(admin, { registrationMode: 'invite', registrationProvider: 'none' });
  await createInvite(admin, { email: 'ivy@example.com' });
  const { text } = await letter('ivy@example.com'), code = /^Invite code: (.{4} .{4})$/m.exec(text)![1]!, browser = new Browser();
  const seen = await previewInvite(code.toLowerCase().replace(' ', '-'), 'ivy');
  expect(seen).toMatchObject({ code: code.replace(' ', ''), email: 'ivy@example.com' });
  await browser.signIn('join', { username: 'ivy', displayName: 'Ivy', code });
  expect((await browser.own('')).security).toMatchObject({ email: 'ivy@example.com', confirmed: true });
  await expect(previewInvite(code, 'ivy')).rejects.toThrow('expired');
  const tries = await Promise.allSettled(Array.from({ length: 12 }, () => previewInvite('AAAA BBBB', 'guesser')));
  expect((tries.at(-1) as PromiseRejectedResult).reason).toMatchObject({ status: 429 });
});
run('an invite by email joins without a password and confirms the address, and its code alone does not', async () => {
  await updateConfig(admin, { registrationMode: 'invite', registrationProvider: 'none' });
  const invite = await createInvite(admin, { email: 'May@example.com' }), { link, text } = await letter('may@example.com');
  expect(text).toContain('admin invited you to Coast'); expect(link).not.toBe(invite.code);
  expect(await previewInvite(link, 'may')).toMatchObject({ email: 'may@example.com' });
  expect(await previewInvite(invite.code, 'may')).toMatchObject({ email: null });
  const browser = new Browser(), who = { username: 'may', displayName: 'May' };
  await expect(browser.signIn('join', { ...who, code: invite.code })).rejects.toMatchObject({ code: 'password_needed' });
  await browser.signIn('join', { ...who, code: link });
  const user = (await browser.who())!.user;
  expect(user).toMatchObject({ username: 'may', email: 'may@example.com' });
  expect((await browser.own('')).security).toMatchObject({ confirmed: true, byMail: true, password: { has: false }, ways: 1, devices: [{ method: 'invite', strange: false }] });
  await expect(browser.own('switches', { byMail: false })).rejects.toMatchObject({ code: 'last_way_in' });
  await expect(browser.signIn('join', { ...who, username: 'may2', code: link })).rejects.toMatchObject({ status: 400 });
  // It counts as an account of its own everywhere a password said so before.
  const [row] = await getSql()`select password_hash is not null as own from users where id = ${user.id}`;
  expect(row.own).toBe(true);
});

run('someone joins with a passkey alone', async () => {
  const invite = await createInvite(admin, {}), browser = new Browser(), chip = new Chip();
  await expect(browser.signIn('join/passkey', { username: 'nia' })).rejects.toBeDefined();
  await expect(browser.signIn('join/passkey', { username: 'may', code: invite.code })).rejects.toMatchObject({ code: 'username_taken' });
  const asked = await browser.signIn('join/passkey', { username: 'nia', displayName: 'Nia', code: invite.code });
  await browser.signIn('join', { username: 'nia', displayName: 'Nia', code: invite.code, passkey: { token: asked.token, response: await chip.make(asked.options) } });
  expect((await browser.own('')).security).toMatchObject({ password: { has: false }, passkeys: [{ host: 'coast.example' }], ways: 1 });
  const back = new Browser(), sign = await back.signIn('passkey', {});
  await back.signIn('passkey/answer', { token: sign.token, response: await chip.sign(sign.options) });
  expect((await back.who())!.user.username).toBe('nia');
});

run('an admin takes away a second step someone lost, but not the owner’s', async () => {
  const { at, id, email } = await settled('oli');
  await at.own('switches', { mailStep: true });
  await expect(clearSecondStep({ id: crypto.randomUUID(), username: 'x', email: null, role: 'user', settings: {} }, id)).rejects.toMatchObject({ status: 403 });
  await expect(clearSecondStep({ ...admin, id: crypto.randomUUID(), owner: false }, admin.id)).rejects.toMatchObject({ code: 'coast_owner_required' });
  expect((await person(admin, id)).account).toMatchObject({ password: true, twice: true });
  await clearSecondStep(admin, id);
  expect((await person(admin, id)).account.twice).toBe(false);
  expect((await letter(email)).text).toContain('Second step: Off');
  expect((await at.own('')).security).toMatchObject({ mailStep: false, twice: false, codes: 0 });
});

run('the mail server is tried before it is kept, and its password never comes back', async () => {
  const input = { host: '127.0.0.1', port: post!.port, security: 'none' as const, from: 'coast@example.com', to: 'admin@example.com' };
  await expect(saveMailSettings(admin, { ...input, port: 1 })).rejects.toMatchObject({ code: 'mail_failed', status: 422, message: 'The mail server didn’t answer on port 1.' });
  expect(JSON.stringify(await saveMailSettings(admin, input))).not.toContain('to"');
  expect((await letter('admin@example.com')).text).toContain('Email works');
  await getSql()`update system_settings set value = value || ${{ username: 'coast', password: 'kept-secret' }}::jsonb where key = 'mail'`;
  expect(JSON.stringify(await mailSettings(admin))).not.toContain('kept-secret');
  await expect(saveMailSettings(admin, { ...input, host: 'localhost', username: 'coast' })).rejects.toMatchObject({ status: 400 });
  await expect(mailSettings({ id: crypto.randomUUID(), username: 'x', email: null, role: 'user', settings: {} })).rejects.toMatchObject({ status: 403 });
});

test('an admin hears why a mail server said no', () => {
  expect(refusal({ code: 'EAUTH', response: '535 5.7.8 Error: authentication failed' }, 587)).toBe('The mail server didn’t take the username or password. iCloud and Gmail want an app password, not the one you sign in with. It said: 535 5.7.8 Error: authentication failed');
  expect(refusal({ code: 'EMESSAGE', response: '550 5.7.0 From address is not\r\n one of your addresses' }, 587)).toContain('on your own domain too. It said: 550 5.7.0 From address is not one of your addresses');
  expect(refusal({ code: 'ETIMEDOUT' }, 465)).toBe('The mail server didn’t answer on port 465.');
  expect(refusal(undefined, 25)).toBe('The mail server didn’t answer on port 25.');
});

run('questions nobody answered are thrown away', async () => {
  await getSql()`update sign_in_challenges set expires_at = now() - interval '1 minute'`;
  await pruneTransientRecords();
  const [left] = await getSql()`select count(*)::int as n from sign_in_challenges`;
  expect(left.n).toBe(0);
});
