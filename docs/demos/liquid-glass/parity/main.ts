import { mount } from 'svelte';
import FoundationFixture from './FoundationFixture.svelte';
import './foundation.css';
mount(FoundationFixture, { target: document.getElementById('app')! });
