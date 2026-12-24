import { mount } from 'svelte';
import Hub from '../hub/Hub.svelte';

mount(Hub, { target: document.body, props: { at: 'settings' } });
