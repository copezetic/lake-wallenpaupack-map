"""Read both weekly EIA series before replacing any part of the price snapshot."""
from datetime import date, timedelta
from pathlib import Path
import json
import math
import subprocess
import tempfile
import xlrd

SERIES = {'regular': 'EMM_EPMR_PTE_R1Y_DPG', 'diesel': 'EMD_EPD2D_PTE_R1Y_DPG'}

def atomic(path, data):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as f:
        tmp = Path(f.name)
        f.write(data)
    tmp.chmod(0o644)
    tmp.replace(path)

def read_series(blob, key):
    book = xlrd.open_workbook(file_contents=blob)
    sheet = book.sheet_by_index(1)
    if sheet.cell_value(1, 1) != key:
        raise ValueError('Unexpected EIA data series')
    rows = {xlrd.xldate_as_datetime(sheet.cell_value(r, 0), book.datemode).date(): sheet.cell_value(r, 1)
            for r in range(3, sheet.nrows) if sheet.cell_value(r, 1) != ''}
    day = max(rows)
    previous = day - timedelta(days=7)
    year = day - timedelta(days=364)
    values = [rows[d] for d in (day, previous, year)]
    if not all(math.isfinite(v) and 0 < v < 30 for v in values):
        raise ValueError('Invalid prices')
    return dict(price=values[0], week=day.isoformat(), lastWeek=values[1], yearAgo=values[2])

def load(fetch, today, snapshot=Path('../docs/gas.json')):
    cache = Path('market')
    cache.mkdir(exist_ok=True)
    pending, prices = {}, {}
    for fuel, key in SERIES.items():
        path = cache / f'eia_{fuel}.xls'
        if fetch:
            url = f'https://www.eia.gov/dnav/pet/hist_xls/{key}w.xls'
            blob = subprocess.check_output(['curl','--fail','--silent','--show-error','--location',
                                            '--proto','=https','--retry','2','--max-time','35',url])
            pending[path] = blob
        else:
            blob = path.read_bytes()
        prices[fuel] = read_series(blob, key)
    week = date.fromisoformat(prices['regular']['week'])
    if prices['diesel']['week'] != week.isoformat() or not 0 <= (today-week).days <= 10:
        raise ValueError('EIA prices stale, future-dated or for different weeks. Keeping previous snapshot.')
    if snapshot.exists() and json.loads(snapshot.read_text())['avg']['regular']['week'] > week.isoformat():
        raise ValueError('EIA week went backwards')
    for path, blob in pending.items():
        atomic(path, blob)
    return prices
