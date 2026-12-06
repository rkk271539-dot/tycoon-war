/**
 * Application entry point (ES Module, zero build step).
 */

import { mountApp } from './ui/app.js';

const root = document.getElementById('app');
if (root) {
  mountApp(root);
}
