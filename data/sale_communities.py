"""Keep the standalone listing guide independent of the full 3D map download."""
import json
from pathlib import Path


def write(data, site):
    subset = {
        'meta': {key: data['meta'][key] for key in ('lat0', 'lon0', 'kx', 'kz')},
        'towns': [{key: town[key] for key in ('n', 'a', 'src')}
                  for town in data['towns'] if town.get('a')],
    }
    (Path(site) / 'sale-communities.json').write_text(json.dumps(subset, separators=(',', ':')) + '\n')


if __name__ == '__main__':
    docs = Path(__file__).resolve().parents[1] / 'docs'
    write(json.loads((docs / 'lake-data.json').read_text()), docs)
