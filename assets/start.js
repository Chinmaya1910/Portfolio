// Runs before the first paint: the saved theme, and whether the homepage can come alive.
(() => {
  const root = document.documentElement;
  root.classList.add('js');
  try {
    const theme = localStorage.getItem('color-theme');
    if (theme === 'light' || theme === 'dark') root.dataset.theme = theme;
  } catch {
    // Without storage the page follows the device.
  }
  const moves = matchMedia('(prefers-reduced-motion: no-preference) and (min-height: 480px)').matches;
  if (!moves || !('WebGL2RenderingContext' in window)) return;
  root.classList.add('live');
  // an address with a section opens there, without a glimpse of the first one
  if (location.hash && location.hash !== '#home') root.classList.add('deep');
})();
