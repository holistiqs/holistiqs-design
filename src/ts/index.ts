import Reveal, { type RevealConfig } from 'reveal.js';
import RevealNotes from 'reveal.js/plugin/notes';
import { pageNumberPlugin } from './page-number.ts';

export interface InitOptions {
  /** Merged over the HolistiQs reveal defaults. */
  reveal?: Record<string, unknown>;
  /** Extra reveal plugins appended after the bundled ones. */
  plugins?: unknown[];
  /** Call window.lucide.createIcons() after init (default true). */
  lucide?: boolean;
}

const DEFAULTS = {
  width: 1920,
  height: 1080,
  margin: 0,
  minScale: 0.1,
  maxScale: 2.0,
  center: false,
  transition: 'none',
  controls: true,
  progress: false,
  hash: true,
};

export function init(options: InitOptions = {}) {
  const deck = new Reveal({
    ...DEFAULTS,
    ...(options.reveal ?? {}),
    plugins: [RevealNotes, pageNumberPlugin(), ...(options.plugins ?? [])],
  } as RevealConfig);
  void deck.initialize().then(() => {
    if (options.lucide !== false && window.lucide) window.lucide.createIcons();
  });
  return deck;
}
