// Show each credit once its picture has replaced the map placeholder.
for (const img of document.querySelectorAll('.pic.ph img:not(.business-logo)')) {
  if (img.complete) continue;
  const credit = img.nextElementSibling;
  credit.hidden = true;
  img.addEventListener('load', () => { credit.hidden = false; }, {once:true});
}

// Each archive link also opens the original picture without JavaScript.
const viewer = document.getElementById('photo-view');
if (viewer && typeof viewer.showModal === 'function') {
  const links = [...document.querySelectorAll('.archive-open')];
  const current = document.getElementById('archive-current');
  let index = 0;
  function show(n) {
    index = (n + links.length) % links.length;
    const link = links[index];
    const caption = link.nextElementSibling.cloneNode(true);
    caption.querySelector('strong').id = 'archive-title';
    current.replaceChildren(link.querySelector('img').cloneNode(), caption);
    document.getElementById('archive-count').textContent = (index + 1) + ' / ' + links.length;
    viewer.scrollTop = 0;
  }
  links.forEach((link, n) => link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    show(n);
    viewer.showModal();
  }));
  viewer.querySelectorAll('[data-step]').forEach(button => {
    button.onclick = () => show(index + Number(button.dataset.step));
  });
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') show(index - 1);
    if (event.key === 'ArrowRight') show(index + 1);
  });
  document.getElementById('archive-close').onclick = () => viewer.close();
  viewer.onclick = event => {
    if (event.target !== viewer) return;
    const box = viewer.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) viewer.close();
  };
}
