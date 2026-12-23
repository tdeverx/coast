import type { Component } from 'svelte';
import type { Feel } from '../shared/feel';
import Tonight from './directions/Tonight.svelte';
export type Entry = { id: string; name: string; set: 'Right side' | 'New containers' | 'Left side' | 'Both sides' | 'Motion'; idea: string; rule?: string; motion: string; has: string; needs: string; tryit: string; feel: Feel; stage?: string; open?: 'left' | 'right' | 'both'; left?: Component; right: Component };
export const explorations: Entry[] = [
  { id: 'tonight', name: 'Tonight', set: 'Right side', idea: 'What wants you, what you were doing, who’s around. In that order, every time.', motion: 'Rows arrive in order; pages push in from the side.', has: 'Resume, friends’ live activity, requests, notifications, weekly minutes.', needs: 'A start time on party invites.', tryit: 'Swipe the invite right. Press a friend. Drag the sidebar shut.', feel: { response: .42, bounce: .14, travel: 18, step: 34, page: 'push' }, right: Tonight }
];
