// Coast's side of the charts: its media types, their colours, icons and words.
// The order is fixed and checked for colour blindness on the chart surface; never reorder or cycle it.
export const media = [
  { id: 'show', name: 'Shows', colour: '#4f8df5', icon: 'play' }, { id: 'film', name: 'Films', colour: '#e8703a', icon: 'film' },
  { id: 'game', name: 'Games', colour: '#12a594', icon: 'gamepad' }, { id: 'book', name: 'Books', colour: '#c9900c', icon: 'library' },
  { id: 'album', name: 'Music', colour: '#d6549b', icon: 'volume' }, { id: 'comic', name: 'Comics', colour: '#7a68ee', icon: 'layers' }
] as const;
export type Medium = typeof media[number]['id'];
export type Amount = 'normal' | 'little' | 'none' | 'loads';
