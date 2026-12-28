/* Applies the saved theme before first paint. Kept external because the CSP forbids inline scripts. */
(function () {
  var root = document.documentElement;
  var stored = null;
  try {
    stored = localStorage.getItem('pocket.theme');
  } catch {
    /* Storage can be unavailable (private mode); fall back to the system theme. */
  }
  var mode = stored === 'light' || stored === 'dark' ? stored : 'auto';
  var dark =
    mode === 'dark' ||
    (mode === 'auto' && !window.matchMedia('(prefers-color-scheme: light)').matches);
  root.dataset.theme = dark ? 'dark' : 'light';
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#0b0e14' : '#f4f5fa');
})();
