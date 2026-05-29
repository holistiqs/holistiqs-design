// lucide is loaded by the consumer as a pinned CDN <script>; it is a runtime global.
// HolistiQsDeck is defined by our IIFE bundle once it loads — optional because code
// may reference window before the bundle has executed.
interface Window {
  lucide?: { createIcons: () => void };
  HolistiQsDeck?: typeof import('./index.ts');
}
