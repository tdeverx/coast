// What Web Push asks for: a message only the browser it is for can read (RFC 8291), and a signature that says it is this server that sends it (RFC 8292).
type Bytes = Uint8Array<ArrayBuffer>;
const curve = { name: 'ECDH', namedCurve: 'P-256' } as const, words = new TextEncoder();
export const bytesOf = (text: string): Bytes => new Uint8Array(Buffer.from(text, 'base64url'));
export const textOf = (bytes: ArrayBuffer | Uint8Array) => Buffer.from(bytes as Uint8Array).toString('base64url');
const joined = (...parts: Uint8Array[]): Bytes => new Uint8Array(Buffer.concat(parts));

/** The keys a browser made for itself. */
export type Keys = { p256dh: string; auth: string };
export type Pair = { privateKey: CryptoKey; publicKey: CryptoKey };
/** Fails for what is no point on the curve, so a wrong key is found when it is handed in. */
export const publicKeyOf = (p256dh: string) => crypto.subtle.importKey('raw', bytesOf(p256dh), curve, true, []);

async function derived(secret: Uint8Array, salt: Uint8Array, info: Uint8Array, length: number): Promise<Bytes> {
  const key = await crypto.subtle.importKey('raw', secret as Bytes, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: salt as Bytes, info: info as Bytes }, key, length * 8));
}
/** The body of a push. `own` and `salt` are new for every message, and only a test says which. */
export async function sealed(message: string, { p256dh, auth }: Keys, own?: Pair, salt: Uint8Array = crypto.getRandomValues(new Uint8Array(16))): Promise<Bytes> {
  own ??= await crypto.subtle.generateKey(curve, true, ['deriveBits']) as Pair;
  const theirs = bytesOf(p256dh), mine = new Uint8Array(await crypto.subtle.exportKey('raw', own.publicKey));
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await publicKeyOf(p256dh) }, own.privateKey, 256));
  const secret = await derived(shared, bytesOf(auth), joined(words.encode('WebPush: info\0'), theirs, mine), 32);
  const [key, nonce] = await Promise.all([derived(secret, salt, words.encode('Content-Encoding: aes128gcm\0'), 16), derived(secret, salt, words.encode('Content-Encoding: nonce\0'), 12)]);
  const box = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt']), joined(words.encode(message), new Uint8Array([2])));
  const size = new Uint8Array(4);
  new DataView(size.buffer).setUint32(0, 4096);
  return joined(salt, size, new Uint8Array([mine.length]), mine, new Uint8Array(box));
}

/** The pair this server signs with. The public half is what a browser is asked to trust. */
export type Signer = { publicKey: string; privateKey: string };
export async function newSigner(): Promise<Signer> {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']) as Pair;
  return { publicKey: textOf(await crypto.subtle.exportKey('raw', pair.publicKey)), privateKey: textOf(await crypto.subtle.exportKey('pkcs8', pair.privateKey)) };
}
/** Who sends it and to which service, until when. */
export async function signature({ publicKey, privateKey }: Signer, to: string, from: string, until: Date): Promise<string> {
  const part = (value: object) => textOf(words.encode(JSON.stringify(value)));
  const said = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: to, exp: Math.floor(until.getTime() / 1000), sub: from })}`;
  const key = await crypto.subtle.importKey('pkcs8', bytesOf(privateKey), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  return `vapid t=${said}.${textOf(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, words.encode(said)))}, k=${publicKey}`;
}
