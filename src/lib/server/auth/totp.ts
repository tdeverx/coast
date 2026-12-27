import { createHmac } from 'node:crypto';

// Codes from an authenticator app, as RFC 6238 has them and every app knows them: SHA-1, six digits, thirty seconds.
const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', STEP_S = 30;

export function newSecret(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) => letters[byte & 31]).join('');
}
function bytesOf(secret: string): Buffer {
  let held = 0, bits = 0;
  const bytes: number[] = [];
  for (const letter of secret) {
    held = (held << 5 | letters.indexOf(letter)) & 0xfff; bits += 5;
    if (bits >= 8) { bits -= 8; bytes.push(held >> bits & 0xff); }
  }
  return Buffer.from(bytes);
}
export function codeAt(secret: string, step: number): string {
  const count = Buffer.alloc(8);
  count.writeBigUInt64BE(BigInt(step));
  const mac = createHmac('sha1', bytesOf(secret)).update(count).digest(), from = mac[mac.length - 1]! & 15;
  return String((mac.readUInt32BE(from) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}
export const stepAt = (now = Date.now()) => Math.floor(now / 1000 / STEP_S);
/** The step a code belongs to: this one, or the one before or after for a clock that is a little off. Never one that was used, or older. */
export function stepOf(secret: string, code: string, used: number | null, now = Date.now()): number | undefined {
  const here = stepAt(now);
  return [here, here - 1, here + 1].find((step) => step > (used ?? -1) && codeAt(secret, step) === code);
}
export function setupAddress(secret: string, account: string, server: string): string {
  const name = `Coast (${server})`;
  return `otpauth://totp/${encodeURIComponent(name)}:${encodeURIComponent(account)}?${new URLSearchParams({ secret, issuer: name }).toString().replaceAll('+', '%20')}`;
}
