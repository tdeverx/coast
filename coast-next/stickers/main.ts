import { mount } from 'svelte';
import App from './App.svelte';

const library = await fetch('data.json').then((answer) => answer.json());
mount(App, { target: document.body, props: { library } });
