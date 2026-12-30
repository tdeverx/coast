import { expect, test } from 'bun:test';
import { bytesOf, newSigner, sealed, signature, textOf } from '../src/lib/server/push/crypto.server';
import { checkedTarget, serviceOf } from '../src/lib/server/push/send.server';

const curve = { name: 'ECDH', namedCurve: 'P-256' };
test('a message is sealed as the standard writes it out', async () => {
  // RFC 8291, section 5.
  const mine = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8', d = 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw';
  const at = bytesOf(mine), jwk = { kty: 'EC', crv: 'P-256', x: textOf(at.slice(1, 33)), y: textOf(at.slice(33)), ext: true };
  const own = { privateKey: await crypto.subtle.importKey('jwk', { ...jwk, d }, curve, true, ['deriveBits']), publicKey: await crypto.subtle.importKey('raw', at, curve, true, []) };
  const body = await sealed('When I grow up, I want to be a watermelon',
    { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' }, own, bytesOf('DGv6ra1nlYgDCS1FRnbzlw'));
  expect(textOf(body)).toBe('DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});

test('the signature holds, and says who, to whom and until when', async () => {
  const own = await newSigner(), header = await signature(own, 'https://web.push.apple.com', 'https://coast.example', new Date(1_800_000_000_000));
  const [, said, sign, key] = /^vapid t=([\w-]+\.[\w-]+)\.([\w-]+), k=([\w-]+)$/.exec(header)!;
  expect(key).toBe(own.publicKey);
  expect(bytesOf(key!).length).toBe(65);
  expect(JSON.parse(Buffer.from(said!.split('.')[1]!, 'base64url').toString())).toEqual({ aud: 'https://web.push.apple.com', exp: 1_800_000_000, sub: 'https://coast.example' });
  const verifies = await crypto.subtle.importKey('raw', bytesOf(key!), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  expect(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, verifies, bytesOf(sign!), new TextEncoder().encode(said!))).toBe(true);
});

test('Coast only sends to the services of the browsers', () => {
  for (const one of ['https://fcm.googleapis.com/fcm/send/a:b', 'https://updates.push.services.mozilla.com/wpush/v2/a', 'https://web.push.apple.com/Qabc', 'https://wns2-by3p.notify.windows.com/w/?token=a']) expect(serviceOf(one).href).toBe(one);
  for (const one of ['http://fcm.googleapis.com/a', 'https://fcm.googleapis.com:8443/a', 'https://fcm.googleapis.com.evil.example/a', 'https://evilpush.apple.com/a', 'https://a@web.push.apple.com/a', 'https://10.0.0.1/a', 'https://storage.googleapis.com/a', 'nonsense'])
    expect(() => serviceOf(one)).toThrow();
});

test('keys that are none are turned away when they are handed in', async () => {
  const endpoint = 'https://web.push.apple.com/a', auth = 'BTBZMqHH6r4Tts7J_aSIgg', p256dh = (await newSigner()).publicKey;
  expect(await checkedTarget({ endpoint, keys: { p256dh, auth } })).toEqual({ endpoint, keys: { p256dh, auth } });
  await expect(checkedTarget({ endpoint, keys: { p256dh, auth: 'short' } })).rejects.toThrow();
  await expect(checkedTarget({ endpoint, keys: { p256dh: textOf(new Uint8Array(65).fill(4)), auth } })).rejects.toThrow();
});
