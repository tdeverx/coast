// What the weather is like for each state. The last one is what a finished page hands over to.
import type { Mood } from '../../system/states/sky';
import type { State } from './states.svelte';
const base = { across: .42, stars: 0, cloud: .3, fog: 0, lamp: 0, pace: .5 };
export const night: Mood = { ...base, sun: -.2, top: '#0a0f2a', mid: '#1d2150', low: '#4a3566', light: '#e8839a', stars: .5, cloud: .2 };
export const moods: Record<State, Mood> = {
  loading: { ...base, sun: .1, top: '#2b2f6b', mid: '#a5557f', low: '#ff9d7a', light: '#ffd9a0', cloud: .45 },
  empty: { ...base, sun: .3, top: '#1f6fae', mid: '#6fb4d6', low: '#f6dcb4', light: '#fff2cf', cloud: .32 },
  row: { ...base, sun: .1, top: '#39425c', mid: '#6d7690', low: '#a9a3ab', light: '#e8d6c4', cloud: .95, fog: .25 },
  failed: { ...base, sun: .16, top: '#272f47', mid: '#535c78', low: '#8f8a96', light: '#e8cdb4', cloud: 1, fog: .3 },
  jellyfin: { ...base, sun: -.34, top: '#060a22', mid: '#15164a', low: '#3b2a72', light: '#8d6bd6', stars: 1, cloud: .12, lamp: 1, pace: .75 },
  offline: { ...base, sun: -.4, top: '#04070f', mid: '#0a1424', low: '#16283a', light: '#5b7f95', stars: .9, cloud: .1 },
  lost: { ...base, sun: .14, top: '#2c4650', mid: '#4f6d74', low: '#7e9896', light: '#f3e6c8', cloud: .4, fog: 1.1 },
  soon: { ...base, sun: -.075, top: '#0d1440', mid: '#4a3a7c', low: '#f0805f', light: '#ffb070', stars: .45, cloud: .35 }
};
export const looking: Mood = { ...moods.jellyfin, pace: 3.2 };
