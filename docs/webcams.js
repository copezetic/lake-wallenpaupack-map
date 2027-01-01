// Shared webcam directory. Keep remote players off the map until a visitor opens a view.
export function webcamSheet({openSheet, panel, esc}, cameras, weatherSheet) {
  if (!cameras?.length) return null;
  const css = document.createElement('style');
  css.textContent = `#panel a.cam-view{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:15px 4px;border-top:1px solid currentColor;text-decoration:none;color:var(--ink)}
#panel .cam-view small,#panel .cam-view strong{display:block}
#panel .cam-view small{font:700 12px var(--sc);letter-spacing:.09em;color:var(--accent)}
#panel .cam-view strong{font-size:19px;line-height:1.25;margin:4px 0}
#panel .cam-view span span{font-size:13px}
#panel .cam-view b{font-size:22px;color:var(--accent)}
#panel .cam-view:hover strong,#panel .cam-view:focus-visible strong{text-decoration:underline}
`;
  document.head.appendChild(css);
  return () => {
      const rows = cameras.map(cam => `<a class="cam-view" href="${esc(cam.url)}" target="_blank" rel="noopener noreferrer">
        <span><small>${esc(cam.area)}</small><strong>${esc(cam.title)}</strong><span>${esc(cam.provider)}</span></span>
        <b aria-hidden="true">↗</b></a>`).join('');
      openSheet('Right now', 'Webcams', '<p>Choose a view to open the camera provider’s page in a new tab. Check the image timestamp for delays.</p>' +
        rows + '<button class="tog" id="camWeather">Local weather</button>');
      panel.querySelector('#camWeather').onclick = weatherSheet;
    };
}
