import '../../../src/app.css';
import '#lib/ui/cards/editor/editor-options.css';
import '../../styles/approved.css';
import '../shared/system.css';
import './kit/chart.css';
import { mount } from 'svelte';
import { keepSpringTiming } from '../../components/internal/motion.js';
import App from './App.svelte';

keepSpringTiming();
mount(App, { target: document.body });
