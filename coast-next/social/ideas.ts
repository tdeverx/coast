// The ideas by number, what each is for, and what the page around them can do.
import type { Post } from './feed';
import type { Title } from '../search/brain/library';

export type Part = 'The feed' | 'Who is on' | 'Together' | 'All of it' | 'Your picks';
export type Idea = { number: number; part: Part; name: string };
export const ideas: Idea[] = [
  { number: 1, part: 'The feed', name: 'Day by day' }, { number: 2, part: 'The feed', name: 'From edge to edge' }, { number: 3, part: 'The feed', name: 'One at a time' }, { number: 4, part: 'The feed', name: 'Round a title' },
  { number: 5, part: 'Who is on', name: 'The room' }, { number: 6, part: 'Who is on', name: 'Friends as channels' },
  { number: 7, part: 'Together', name: 'What you do next' }, { number: 8, part: 'Together', name: 'The week between you' }, { number: 9, part: 'Together', name: 'A club' },
  { number: 10, part: 'Together', name: 'Saying something' },
  { number: 11, part: 'All of it', name: 'Our pick, together' },
  { number: 12, part: 'Your picks', name: 'Social' }, { number: 13, part: 'Your picks', name: 'A club beside it' },
];
export const parts: Part[] = ['The feed', 'Who is on', 'Together', 'All of it', 'Your picks'];
export type Does = {
  open: (id: string) => void; play: (title: Title) => void;
  kept: (id: string) => boolean; keep: (id: string) => void;
  /** A friend, in the sidebar. */
  meet: (name: string) => void; go: (number: number) => void;
  /** What was said about it and what you answer, in the sidebar. */
  talk: (post: Post) => void;
  /** Says something about a title, in the sidebar. */
  say: (title: Title) => void;
  /** A page of its own for a club. */
  club: () => void;
  /** Watches along, or asks to. */
  join: (name: string) => void; joined: (name: string) => boolean;
};
