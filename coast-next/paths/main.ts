import { mount } from 'svelte';
import App from './App.svelte';

// Words in the world are drawn once, so the type has to be there first.
await Promise.race([Promise.all([document.fonts.load('650 14px Inter'), document.fonts.load('800 20px Inter')]), new Promise((done) => setTimeout(done, 1500))]);
mount(App, { target: document.body });
