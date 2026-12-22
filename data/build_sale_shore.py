"""Export WallyMap's projected shoreline only. No listing or credential data."""
from pathlib import Path
import json
root = Path(__file__).resolve().parents[1]
data = json.loads((root/'docs/lake-data.json').read_text())
lake = max((w for w in data['water'] if w.get('n') == 'Lake Wallenpaupack'), key=lambda w:len(w['o']))
geo = {k:data['meta'][k] for k in ('lat0','lon0','kx','kz')}
geo['rings'] = [lake['o'], *lake.get('h', [])]
(root/'worker/shore.json').write_text(json.dumps(geo, separators=(',',':'))+'\n')
