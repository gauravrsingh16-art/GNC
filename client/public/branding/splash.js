(() => {
  let seen = false;
  try {
    seen = sessionStorage.getItem('maze-chase-loaded') === 'yes';
    sessionStorage.setItem('maze-chase-loaded', 'yes');
  } catch { /* The intro still finishes when browser storage is unavailable. */ }
  if (seen || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.documentElement.classList.add('branding-seen');
  }
  window.setTimeout(() => {
    document.documentElement.classList.add('branding-seen');
    document.getElementById('startup-splash')?.remove();
  }, 800);
})();
