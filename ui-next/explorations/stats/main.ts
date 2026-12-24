import '../../../src/app.css';
import '#lib/ui/cards/editor/editor-options.css';
import '../../styles/approved.css';
import '../../system/system.css';
import '../../system/hero/tokens.css';
import '../charts/kit/chart.css';
import { mount } from 'svelte';
import { keepSpringTiming } from '../../components/internal/motion.js';
import App from './App.svelte';

keepSpringTiming();
mount(App, { target: document.body });
