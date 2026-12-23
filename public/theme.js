// Applies the saved theme before first paint so the page never flashes the wrong one.
(function () {
  try {
    var t = localStorage.getItem('dp-theme') || 'dark';
    if (t === 'system') t = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    document.documentElement.dataset.theme = t;
  } catch {
    /* storage unavailable: keep the dark default */
  }
})();
