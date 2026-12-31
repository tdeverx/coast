import { mount } from 'svelte';
import View from './View.svelte';

window.addEventListener('hashchange', () => location.reload());
mount(View, { target: document.body });
