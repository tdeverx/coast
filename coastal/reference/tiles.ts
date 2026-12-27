import type { TileContent } from '../index';
import { amber, ferry, rowan, saltglass } from './made-up';
// An address of this page ends in the name of a piece, so what is made up may not have one as its id.
/** One of each size, and of each start a tile can have. */
export const tiles = {
  banner: { id: 'made-up-banner', label: saltglass.name, line: 'Drama, 2 seasons', icon: 'film', fit: 'banner', art: saltglass.wide, shape: 'behind', done: 0.4 },
  fades: { id: 'made-up-fades', label: saltglass.name, line: '4', icon: 'film', fit: 'row', art: saltglass.wide, shape: 'behind', fades: true, inline: true },
  tile: { id: 'made-up-tile', label: 'Watch', icon: 'film', fit: 'tile', here: true },
  person: { id: 'made-up-person', label: 'Rowan', icon: 'user', fit: 'tile', person: { name: 'Rowan', status: { label: 'Online', tone: 'success' } } },
  half: { id: 'made-up-half', label: 'Your list', line: '12', icon: 'bookmark', fit: 'half' },
  row: { id: 'made-up-row', label: ferry.name, line: 'Thriller', icon: 'film', fit: 'row', art: ferry.tall, shape: 'poster' },
  face: { id: 'made-up-face', label: rowan.name, line: 'Watching Low Sun', icon: 'user', fit: 'row', art: rowan.face, shape: 'circle' },
  line: { id: 'made-up-line', label: 'Settings', line: 'Playing', icon: 'settings', fit: 'line', opens: true },
  bare: { id: 'made-up-bare', label: amber.name, line: 'Not in your library', icon: 'external', fit: 'line', bare: true, href: '#tile' },
} satisfies Record<string, TileContent>;
