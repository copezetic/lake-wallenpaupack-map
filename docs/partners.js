(() => {
  const root = document.querySelector('#share-kit');
  if (!root) return;
  const get = s => root.querySelector(s);
  const field = get('textarea'), preview = get('#sample'), button = get('#copy-code');
  const destination = get('#destination'), status = get('[role=status]');
  function render() {
    const source = get('#audience').value, mode = get('#format').value;
    const frame = mode === 'frame';
    destination.disabled = frame;
    const path = frame ? '/' : destination.value;
    const url = 'https://wallymap.com' + path + '?utm_source=' + source;
    const link = document.createElement('a');
    link.href = url;
    link.textContent = path === '/' ? 'Explore Lake Wallenpaupack on WallyMap' : destination.selectedOptions[0].textContent + ' · WallyMap';
    preview.replaceChildren();
    if (frame) {
      const map = document.createElement('iframe');
      map.title = 'Interactive Lake Wallenpaupack map';
      map.width = '100%';
      map.height = '420';
      map.loading = 'lazy';
      map.style.border = '0';
      map.src = url + '&embed';
      preview.append(map);
    } else if (mode === 'badge') {
      const image = new Image(248,72);
      image.src = 'https://wallymap.com/explore-lake.svg';
      image.alt = link.textContent;
      image.style.cssText = 'max-width:100%;height:auto';
      link.replaceChildren(image);
    }
    preview.append(link);
    field.value = mode === 'link' ? url : preview.innerHTML;
    button.textContent = mode === 'link' ? 'Copy link' : 'Copy HTML';
    status.textContent = '';
    get('#share-help').textContent = frame ? 'The embed opens the full lake map. Paste the HTML into a custom code block.' :
      mode === 'badge' ? 'Paste the badge HTML into a custom code block.' : 'Paste the link into a guest email or digital welcome book.';
  }
  root.addEventListener('change',render);
  button.onclick = async () => {
    try { await navigator.clipboard.writeText(field.value); status.textContent = 'Copied.'; }
    catch { field.focus(); field.select(); status.textContent = 'Selected. Use your device’s Copy command.'; }
  };
  render();
})();
