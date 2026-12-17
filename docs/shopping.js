// Keep the Things to Do page's 3D links and same-page shortcuts in step with its filter.
(() => {
  const filters = document.getElementById('fch');
  const shopping = filters.querySelector('button[data-g="shopping"]');
  if (!shopping) return;
  const links = [...document.querySelectorAll('.bar>a.btn,.hero a.btn:first-child,.tabs a[href^="/?show="]')]
    .map(a => [a, a.getAttribute('href'), a.textContent]);
  function sync() {
    const active = shopping.getAttribute('aria-pressed') === 'true';
    if (!active && location.hash === '#shopping') history.replaceState(null, '', location.pathname + location.search);
    for (const [a, url, label] of links) {
      a.setAttribute('href', active ? '/?shopping' : url);
      if (!a.closest('.tabs')) a.textContent = active ? 'Shopping in 3D' : label;
    }
  }
  document.addEventListener('click', event => {
    const a = event.target.closest('a');
    if (!a || a.pathname !== location.pathname || a.hash !== '#shopping' || event.ctrlKey || event.metaKey || event.shiftKey) return;
    document.getElementById('fq').value = '';
    document.getElementById('ft').value = '';
    shopping.click();
  });
  filters.addEventListener('click', sync);
  document.getElementById('fx').addEventListener('click', sync);
  sync();
})();
