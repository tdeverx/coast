// One thing Coast tells you. The same object is the toast, the row in the hub and the point on the timeline,
// so answering it anywhere answers it everywhere.
import type { IconName } from '../../components/internal/Icon.svelte';
import type { HubPage } from '../demo/coast.svelte';
import type { Shape } from '../charts/kit/Badge.svelte';

/** passes: about something you just did, gone in a moment and never listed. stays: kept in Activity. waits: needs you, and is counted until you answer. */
export type Level = 'passes' | 'stays' | 'waits';
export type Group = 'friends' | 'library' | 'goals' | 'coast';
export type Act = { text: string; icon?: IconName; says: string; line?: string; run?: () => void };
export type Say = {
  id: string; level: Level; group: Group; text: string; line?: string; at?: string; seen?: boolean;
  who?: string[]; art?: string; icon?: IconName; bad?: boolean; badge?: { art: string; shape: Shape };
  /** Yes and no, or one thing you can do. */
  answer?: { yes: string; yesLine?: string; no: string }; act?: Act; undo?: boolean;
  steps?: number; seconds?: number; work?: { done: number; of: number; says: string }; holds?: boolean; urgent?: boolean; go?: HubPage;
};
export const long = { passes: 4200, stays: 6000, waits: 8000 };
export class Note {
  id; level; group; at; urgent; go; badge; bad = $state(false); icon = $state<IconName>(); work = $state<Say['work']>();
  text = $state(''); line = $state<string>(); who = $state<string[]>(); art; seen = $state(false);
  answer = $state<Say['answer']>(); act = $state<Act>(); undo = $state(false); steps = $state<number>(); seconds = $state<number>(); holds = $state(false);
  /** How much longer it is on screen, in milliseconds. */
  left = $state(0); open = $state(false);
  /** It arrived while you were looking at the hub, so it starts at the top there instead of on the page. */
  fresh = $state(false);
  #was: Partial<Note> | undefined;
  constructor(s: Say) {
    this.id = s.id; this.level = s.level; this.group = s.group; this.at = s.at ?? '8:46'; this.urgent = !!s.urgent; this.go = s.go; this.badge = s.badge; this.art = s.art;
    this.bad = !!s.bad; this.icon = s.icon; this.work = s.work; this.text = s.text; this.line = s.line; this.who = s.who; this.seen = !!s.seen; this.answer = s.answer; this.act = s.act;
    this.undo = !!s.undo; this.steps = s.steps; this.seconds = s.seconds; this.holds = !!s.holds; this.open = s.level === 'waits'; this.left = long[s.level];
  }
  #change(text: string, line?: string) {
    const { answer, act, bad, holds, open, seconds, icon } = this; this.#was = { text: this.text, line: this.line, answer, act, bad, holds, open, seconds, icon };
    this.text = text; if (line) this.line = line; this.answer = this.act = this.seconds = undefined; this.open = this.holds = this.bad = false; this.seen = true; this.left = 3600;
  }
  reply(yes: boolean) { const a = this.answer; if (!a) return; this.#change(yes ? a.yes : a.no, yes ? a.yesLine : undefined); this.undo = true; }
  /** The row says what happened, where you pressed. Coast answering again takes a moment. */
  run() { const a = this.act; if (!a) return; const fix = this.bad; this.#change(a.says, a.line); if (fix) this.icon = 'check'; a.run?.(); this.undo = false; }
  back() {
    this.undo = false; this.left = 2600;
    if (this.#was) { Object.assign(this, this.#was); this.#was = undefined; this.left = long[this.level]; } else { this.text = 'Put back'; this.icon = 'replay'; }
  }
  finish() { if (!this.work) return; this.text = this.work.says; this.work = undefined; this.undo = true; this.left = long.passes; }
}
