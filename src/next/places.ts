import type { IconName } from 'coastal';

/** The pages the menu leads to. Each keeps the address it has in the classic interface. */
export const places: readonly { href: string; name: string; icon: IconName }[] = [
  { href: '/for-you', name: 'For You', icon: 'home' },
  { href: '/library', name: 'Library', icon: 'layers' },
  { href: '/discover', name: 'Discover', icon: 'search' },
];
