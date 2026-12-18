// Same local coordinates as lake.svg and WallyMap. The large USGS raster is opt-in.
function storyMap(atlas) {
  const find = selector => atlas.querySelector(selector);
  const tools = find('.map-tools'), canvas = find('.canvas'), svg = find('svg');
  const select = find('select'), historic = find('image'), fade = find('.fade');
  const toggle = find('[type=checkbox]'), opacity = find('[type=range]');
  const stops = [...atlas.querySelectorAll('li')].map((item, i) => {
    const label = (i + 1) + ' · ' + item.querySelector('strong').textContent;
    const pin = document.createElement('button');
    pin.className = 'map-pin';
    pin.textContent = i + 1;
    pin.title = label;
    pin.setAttribute('aria-label', label);
    pin.onclick = () => choose(i);
    canvas.append(pin);
    select.add(new Option(label, i));
    return {x: +item.dataset.x, y: +item.dataset.z, item, pin};
  });

  const entries = [...(atlas.closest('.trip')?.querySelectorAll('[data-stop]') || [])];
  entries.forEach((link, i) => {
    // A pin also leads back to its full photo, address and source in the itinerary.
    const card = link.closest('li');
    const photo = card?.querySelector('.store-photo img');
    if (card?.closest('.artisan') && photo && stops[i]) {
      card.id = 'stop-' + (i + 1);
      const preview = document.createElement('a');
      preview.href = '#' + card.id;
      preview.className = 'stop-preview';
      preview.setAttribute('aria-label', 'See photo and address for ' + stops[i].item.querySelector('strong').textContent);
      const image = photo.cloneNode();
      image.alt = '';
      preview.append(image);
      stops[i].item.prepend(preview);
    }
    link.onclick = event => {
      event.preventDefault();
      choose(i);
      atlas.scrollIntoView({block:'center'});
      select.focus({preventScroll:true});
    };
  });
  let selected = 0, cx, cy, scale, fit, drag;
  const xs = stops.map(s => s.x), ys = stops.map(s => s.y);
  const west = Math.min(...xs), east = Math.max(...xs);
  const north = Math.min(...ys), south = Math.max(...ys);

  function render() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const x0 = cx - w / scale / 2, y0 = cy - h / scale / 2;
    svg.setAttribute('viewBox', [x0, y0, w / scale, h / scale].join(' '));
    svg.querySelector('use').style.opacity = Math.min(1, scale * 10);
    const used = [];
    const collides = (x,y) => x < 21 || x > w-21 || y < 22 || y > h-67 ||
      used.some(([a,b]) => Math.hypot(x-a,y-b) < 39);
    // Offset close markers in the overview. A thin leader ends at the actual coordinate.
    for (const {x, y, pin} of stops) {
      const px = (x - x0) * scale, py = (y - y0) * scale;
      let dx = 0, dy = 0;
      // Move the number clear of the small islands when inspecting a stop.
      if (scale > fit && Math.abs(px-w/2)<2 && Math.abs(py-h/2)<2) {
        dx = 48;
        dy = -48;
      }
      for (let n = 0; n < 16 && collides(px+dx, py+dy); n++) {
        const angle = Math.atan2(h/2-py, w/2-px) + n * Math.PI / 4;
        dx = Math.cos(angle) * (n < 8 ? 42 : 78);
        dy = Math.sin(angle) * (n < 8 ? 42 : 78);
        if (n === 15 && collides(px+dx, py+dy)) dx = dy = 0;
      }
      used.push([px+dx, py+dy]);
      pin.hidden = px < 0 || px > w || py < 0 || py > h;
      pin.style.left = (px+dx)+'px';
      pin.style.top = (py+dy)+'px';
      pin.style.setProperty('--leader', Math.hypot(dx,dy)+'px');
      pin.style.setProperty('--angle', Math.atan2(-dy,-dx)+'rad');
    }
    const length = [5000,2000,1000,500,200,100,50,20].find(l => l*scale <= 84);
    find('.distance').textContent = length >= 1000 ? (length/1000)+' km' : length+' m';
    find('.distance').style.width = length*scale+'px';
    plus.disabled = scale >= 1.5;
    minus.disabled = scale <= fit;
  }

  function overview() {
    if (!canvas.clientWidth) return;
    cx = (east + west) / 2;

    fit = Math.min((canvas.clientWidth-100)/Math.max(east-west,900),
                   (canvas.clientHeight-120)/Math.max(south-north,900));
    cy = (north + south) / 2 + 16 / fit;
    scale = fit;
    render();
  }
  function choose(i, focus = true) {
    selected = select.selectedIndex = i;
    entries.forEach((link,n) => {
      if (n === i) link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    });
    stops.forEach(({pin,item}, n) => {
      item.hidden = i !== n;
      pin.setAttribute('aria-pressed', n === i);
    });
    if (focus) {
      cx = stops[i].x;
      cy = stops[i].y;
      scale = Math.max(scale, canvas.clientWidth / 1500);
      render();
    }
  }
  const [plus, minus, reset] = atlas.querySelectorAll('.zoom button');
  plus.onclick = () => {
    if (scale === fit) { cx = stops[selected].x; cy = stops[selected].y; }
    scale = Math.min(1.5, scale * 1.8);
    render();
  };
  minus.onclick = () => { scale /= 1.8; scale <= fit ? overview() : render(); };
  reset.onclick = overview;
  select.onchange = () => choose(select.selectedIndex);
  find('.chooser button').onclick = () => choose((selected + stops.length - 1) % stops.length);
  find('.chooser button:last-child').onclick = () => choose((selected + 1) % stops.length);

  canvas.onpointerdown = event => {
    if (event.target !== canvas || event.button !== 0) return;
    drag = {x:event.clientX, y:event.clientY, cx, cy};
    canvas.setPointerCapture(event.pointerId);
  };
  canvas.onpointermove = event => {
    if (!drag || !canvas.hasPointerCapture(event.pointerId)) return;
    cx = Math.min(east+500, Math.max(west-500, drag.cx - (event.clientX-drag.x)/scale));
    cy = Math.min(south+500, Math.max(north-500, drag.cy - (event.clientY-drag.y)/scale));
    render();
  };
  canvas.onlostpointercapture = () => { drag = null; };
  if (toggle) {
    historic.onerror = () => {
      toggle.checked = false;
      toggle.disabled = fade.hidden = true;
      find('.compare span').textContent = 'Map unavailable';
    };
    opacity.oninput = () => historic.style.opacity = toggle.checked ? opacity.value / 100 : 0;
    toggle.onchange = () => {
      fade.hidden = !toggle.checked;
      if (toggle.checked && !historic.hasAttribute('href')) historic.setAttribute('href','/historic.jpg');
      opacity.oninput();
    };
  }
  tools.hidden = false;
  toggle?.onchange();
  choose(0, false);
  overview();
  new ResizeObserver(overview).observe(canvas);
}
// Each method retains its own selection. Native anchors keep the full guide usable without JS.
const methods = document.querySelector('.methods');
if (methods) {
  const trips = [...document.querySelectorAll('.trip')];
  const openMethod = hash => {
    const active = trips.find(t => '#'+t.id === hash || '#map-'+t.id === hash);
    if (!active) return;
    trips.forEach(t => { t.hidden = t !== active; });
    for (const link of methods.querySelectorAll('a')) {
      if (link.hash === '#'+active.id) link.setAttribute('aria-current','true');
      else link.removeAttribute('aria-current');
    }
  };
  openMethod('#shore');
  openMethod(location.hash);
  methods.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    openMethod(link.hash);
    history.replaceState(null, '', link.hash);
  });
  window.addEventListener('hashchange', () => openMethod(location.hash));
}
document.querySelectorAll('.atlas').forEach(storyMap);

for (const comparison of document.querySelectorAll('.rephoto')) {
  const slider = comparison.querySelector('input');
  slider.parentElement.hidden = false;
  const update = () => comparison.style.setProperty('--split', slider.value + '%');
  slider.addEventListener('input', update);
  update();
}
