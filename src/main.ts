import { mount } from 'svelte';
import App from './App.svelte';
import './app.css';
import { startAi } from './lib/ai';

// The AI keys are read first, from the keychain in the desktop app, so every
// tab can use them as soon as it opens. A failure only means no key.
startAi()
  .catch(() => {})
  .finally(() => mount(App, { target: document.getElementById('app')! }));
