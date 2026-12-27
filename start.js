// Runs before the page shows. "live": the 3D laptop and the long scroll. Without it the page keeps its still pictures, and everything works.
(() => {
  document.documentElement.classList.add('js');
  const plain = matchMedia('(prefers-reduced-motion:reduce)').matches || navigator.connection?.saveData || /[?&]still\b/.test(location.search);
  let can = false;
  try { can = !plain && !!window.createImageBitmap && !!document.createElement('canvas').getContext('webgl2'); } catch {}
  if (can) document.documentElement.classList.add('live');
})();
