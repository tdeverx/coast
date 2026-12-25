import { mount } from 'svelte';
import { blurs } from '../../coastal';
import ForYou from './ForYou.svelte';

// A test copy starts with the progressive blur where things scroll away; the review panel switches it.
if (import.meta.env.VITE_BLUR_TEST) blurs.away = true;
mount(ForYou, { target: document.body });
