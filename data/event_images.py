"""Inline only on pages with remote event pictures, before images start loading."""
import json

_lake = json.load(open('../docs/img/credits.json'))['photos']['lake-mist']
_credit = 'Lake Wallenpaupack · ' + _lake['artist'].split(' from ')[0] + ', ' + _lake['licence']
LAKE_PHOTO = dict(src='/img/lake-mist.jpg', page=_lake['source'], credit=_credit, alt='Lake Wallenpaupack')

def event_photos(events, media):
    """Keep a credited regional image for new events awaiting an organizer picture."""
    photos = {k: dict(v, event=True) for k, v in media['photos'].items()}
    for row in events['events'] + events.get('markets', []):
        photos.setdefault(row['n'], LAKE_PHOTO)
    return photos

EVENT_PHOTO_SCRIPT = '''<script>
function eventPhotoFallback(img) {
  img.onerror = null;
  const box = img.closest('.hero,.pic,.cd,.rmhero');
  const credit = box && box.querySelector('.pc,.cr,.ft span');
  if (credit) {
    credit.textContent = %s;
    if (credit.matches('a')) credit.href = %s;
  }
  img.alt = 'Lake Wallenpaupack';
  img.src = '/img/lake-mist.jpg';
}
</script>''' % (json.dumps(_credit), json.dumps(_lake['source']))
