/** Keeps mobile flows predictable: a new tab or exercise always starts at the top. */
export function scrollPageToTop(behavior: ScrollBehavior = 'auto'): void {
  if (typeof window === 'undefined') return;
  window.scrollTo({ top: 0, left: 0, behavior });
}
