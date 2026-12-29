import type { Owned } from './game.svelte';
import type { CardId } from './shows';
import type { Drawn } from './rules';

/** What has the whole screen. */
export type Moment =
  | { kind: 'watch' }
  | { kind: 'shelf' }
  | { kind: 'open'; pack: Owned }
  | { kind: 'card'; card: CardId; tier: number; turns?: boolean }
  | { kind: 'fuse'; card: CardId; to: number }
  | { kind: 'trade'; mine: Drawn; theirs: Drawn };
