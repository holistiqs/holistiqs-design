type SlideEl = { querySelector(sel: string): { textContent: string | null } | null };
type Deck = {
  getHorizontalSlides(): SlideEl[];
  on(event: 'ready', cb: () => void): void;
};

const pad2 = (n: number): string => String(n).padStart(2, '0');

export function pageNumberPlugin() {
  return {
    id: 'holistiqs-page-number',
    init(deck: Deck) {
      const fill = () => {
        const slides = deck.getHorizontalSlides();
        const total = slides.length;
        slides.forEach((slide, i) => {
          const el = slide.querySelector('.chrome-bottom .pages');
          if (el) el.textContent = `${pad2(i + 1)} / ${pad2(total)}`;
        });
      };
      deck.on('ready', fill);
    },
  };
}
