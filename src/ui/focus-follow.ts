// Every act's copy is position:fixed and stays in the page while another act is
// on screen, so Tab can reach a link nobody can see. The browser will not
// scroll to a fixed element by itself: bring its act on screen instead.
export function followFocus(isActive: (actIndex: number) => boolean): void {
  // Returning to the tab focuses the same link again. The reader may have
  // scrolled away from it since, and must not be thrown back.
  let focusedOnLeave: EventTarget | null = null;
  window.addEventListener('blur', () => {
    focusedOnLeave = document.activeElement;
  });
  // That focus arrives together with the window's own, so anything later is a real Tab.
  window.addEventListener('focus', () => {
    window.setTimeout(() => (focusedOnLeave = null));
  });

  document.addEventListener('focusin', (event) => {
    const restored = event.target === focusedOnLeave;
    focusedOnLeave = null;
    if (restored) return;

    const section = (event.target as Element).closest<HTMLElement>('section[data-act-index]');
    if (!section || isActive(Number(section.dataset.actIndex))) return;
    section.scrollIntoView(); // stops at the act's scroll-margin-top, like its links
  });
}
