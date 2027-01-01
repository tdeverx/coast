import type { ChatLine, Face } from 'coastal';
import type { Speaker, Word, WordPlace } from '#lib/social/words.js';
import { emojis, reactionLabels } from '#lib/social/model.js';
import { many } from '../when';

export const reactions = emojis.map(sign => ({ sign, label: reactionLabels[sign] }));
export const face = (speaker: Speaker): Face => ({ name: speaker.username, art: speaker.avatar ?? undefined });
export const faces = (speakers: Speaker[]) => [...new Map(speakers.map(who => [who.username, face(who)])).values()];

/** What friends gave it together. One alone is no score, that is their review. */
export function friendsGave(words: Word[]) {
  const stars = words.flatMap((word) => word.stars ?? []);
  return stars.length > 1 ? { score: String(Math.round((stars.reduce((sum, one) => sum + one, 0) / stars.length) * 10) / 10), line: many(stars.length, 'rating') } : undefined;
}

const digits = (n: number) => String(n).padStart(2, '0');
function clock(at: number) {
  const hours = Math.floor(at / 3600);
  return [hours || undefined, digits(Math.floor(at / 60) % 60), digits(at % 60)].filter(Boolean).join(':');
}

export const episodeOf = (season: number | null | undefined, episode: number) => `S${digits(season ?? 0)}E${digits(episode)}`;

export function placeOf(place: WordPlace) {
  const part = place.episode != null ? episodeOf(place.season, place.episode)
    : place.track != null ? `Track ${place.track}` : '';
  const at = place.at;
  const label = place.finished ? 'The end' : !at ? 'The beginning'
    : place.unit === 'pages' ? `Page ${at}` : place.unit === 'minutes' ? `${at} min` : clock(at);
  return [part, label].filter(Boolean).join(' · ');
}

/** One part of it as a whole, in a word or two: an episode, a song, or the page someone is on. */
export const partOf = (place: WordPlace) => place.episode != null ? episodeOf(place.season, place.episode) : place.track != null ? `Track ${place.track}` : placeOf(place);

export const waitingFor = (count: number) => `${many(count, 'comment waits', 'comments wait')} further on`;

export function lineOf(word: Word): ChatLine {
  return {
    id: word.id, text: word.body ?? '', from: word.mine ? undefined : face(word), removes: word.mine,
    signs: word.reactions.map(({ emoji, count, by }) => ({
      sign: emoji, count, by: by.map(who => who.mine ? undefined : face(who)),
    })),
  };
}
