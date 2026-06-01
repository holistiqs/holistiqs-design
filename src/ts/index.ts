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
  // reveal's stock print stylesheet (white page, black headings, resized
  // fonts) is gated entirely on `html:not(.print-pdf)`. Add the class so plain
  // Ctrl+P keeps the dark, designed deck and our @media print layout
  // (reveal-integration.css) owns the page. No screen effect — every reveal
  // `print-pdf` rule lives inside that one print block. reveal's own
  // ?print-pdf export sets the same class, so this is idempotent there.
  document.documentElement.classList.add('print-pdf');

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

/**
 * Open the browser's print dialog to export the deck as PDF. With the brand
 * print CSS in place this produces a dark, vector (selectable-text),
 * one-slide-per-page PDF — choose "Save as PDF" and keep margins at default.
 * Provided so a deck can wire a button / agent action to PDF export without
 * the consumer knowing the underlying mechanism.
 */
export function exportPDF() {
  window.print();
}
