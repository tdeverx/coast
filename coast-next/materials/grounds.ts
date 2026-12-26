// Pictures to see a material on, from the brightest there is to nearly black.
import { from } from '../for-you/media';
import snow from './art/snow.webp?url';

const wide = (id: string) => from(0).find((title) => title.id === id)!.wide;
export const grounds = [
  { value: 'busy', label: 'Busy', art: wide('glasshouse-nine') },
  { value: 'snow', label: 'Nearly white', art: snow },
  { value: 'warm', label: 'Warm and bright', art: wide('low-sun') },
  { value: 'dark', label: 'Dark', art: wide('night-ferry') },
];
