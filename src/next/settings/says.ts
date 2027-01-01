// What a row of the settings says at its end, by its tab. Only what one thing can say: a row with many things in it says nothing.
import type { Value } from './kinds';

const seen: Record<string, string> = { public: 'Everyone', friends: 'Friends', private: 'Only you' };
export const says = ({ now, theme, twice, connected }: {
  /** What a setting is on. Nothing where whoever looks does not have it. */
  now: (id: string) => Value | undefined;
  /** What the theme is called. */
  theme: string;
  /** Signing in asks for a second step. Nothing until Coast answered, like `connected`. */
  twice?: boolean;
  connected?: number;
}): Record<string, string | undefined> => ({
  security: twice === undefined ? undefined : `Second step ${twice ? 'on' : 'off'}`,
  privacy: seen[String(now('audience'))],
  appearance: theme,
  playback: now('next') === undefined ? undefined : `Autoplay ${now('next') ? 'on' : 'off'}`,
  notifications: ({ everything: 'Everything', calm: 'Calm', silent: 'Silent' } as Record<string, string>)[String(now('hear'))],
  services: connected === undefined ? undefined : connected ? `${connected} connected` : 'None',
});
