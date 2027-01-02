import { mount } from 'svelte';
import App from './App.svelte';
import { all, bring } from './picking.svelte';

const asked = decodeURIComponent(location.hash.slice(1)).split('--')[0];
await bring(all.find(({ id }) => id === asked) ?? all[0]!);
mount(App, { target: document.body });
