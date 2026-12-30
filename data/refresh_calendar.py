"""Rebuild time-sensitive pages in a clean release checkout. No network unless --fuel."""
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time
from datetime import date,timedelta

os.chdir(Path(__file__).resolve().parent)
os.environ['TZ']='America/New_York'
time.tzset()
today=date.today()
root=Path('../docs')
fuel_error=False
def build(name,*args):
    subprocess.run([sys.executable, '-B', name+'.py', *args],check=True)

if '--fuel' in sys.argv:
    try:
        build('build_gas','fetch')
    except subprocess.CalledProcessError:
        fuel_error=True
        print('Fuel refresh failed. Retaining previous gas.json.',file=sys.stderr)

# Preserve unchanged pages, including their original build date.
old={p:p.read_bytes() for p in root.rglob('*.html')}
build('build_seo')
build('build_visit')
build('build_short_links')
for path, prior in old.items():
    if not path.exists():continue
    new=path.read_bytes()
    if new!=prior and re.sub(rb'Page built \d{4}-\d\d-\d\d',b'Page built',prior)==re.sub(rb'Page built \d{4}-\d\d-\d\d',b'Page built',new):
        path.write_bytes(prior)
week=json.loads((root/'outings.json').read_text())
if week['end']!=(today+timedelta(days=6-today.weekday())).isoformat():
    raise ValueError('Weekend dates do not match Pennsylvania time')
calendar=(root/'guide/events.html').read_text()
if any(end<today.isoformat() for end in re.findall(r'data-end="([0-9-]+)"',calendar)):
    raise ValueError('Expired event in calendar')
build('build_offline')
print('Calendar ready for',today,week['dates'])
if fuel_error:print('WARNING fuel refresh requires attention',file=sys.stderr)
