import sharp from 'sharp';
import { packArtwork } from '#lib/auth/home-profile.js';
import { avatarBytes } from './avatar-storage.server.js';

const WAIT_MS = 4000, MOST = 8 * 1024 * 1024, SIZE = 192;
/** Someone's picture as an email carries it: a small square PNG, in base64. Without one, or when it can't be had right now, the email goes out without a face. */
export async function avatarForLetter(userId: string, avatar: string | null | undefined): Promise<string | undefined> {
  if (!avatar) return;
  try {
    // Only what Coast itself hands out is fetched, from its one address.
    const bytes = packArtwork(avatar) ? await fetched(avatar) : await avatarBytes(userId, avatar);
    return bytes && (await sharp(bytes, { limitInputPixels: 40_000_000 }).rotate().resize(SIZE, SIZE, { fit: 'cover' }).png().toBuffer()).toString('base64');
  } catch { return; }
}
async function fetched(address: string) {
  const answer = await fetch(address, { signal: AbortSignal.timeout(WAIT_MS), redirect: 'error' });
  if (!answer.ok || Number(answer.headers.get('content-length') ?? 0) > MOST) return;
  return Buffer.from(await answer.arrayBuffer());
}
