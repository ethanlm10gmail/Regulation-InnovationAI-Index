"""Export the Laidlaw AI Index workbook to the website's data files.
Usage: python3 tools/export_data.py "path/to/Laidlaw AI Index - Scoring Workbook.xlsx"
Recalculate the workbook in Excel/LibreOffice and save before running, so cached formula values are current."""
import sys, os, json, csv, re
from openpyxl import load_workbook
src = sys.argv[1]
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
os.makedirs(out, exist_ok=True)
wb = load_workbook(src, data_only=True)
sm = wb['Score Matrix']; el = wb['Evidence Log']
keys = ['legislative_status','risk_classification','enforcement','transparency','data_governance','prohibited_practices',
        'public_investment','talent','innovation_regulation','private_investment','research_output','compute']
names = [sm.cell(2, c).value for c in range(3, 15)]
slug = lambda s: re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')
rows = []
for r in range(3, 54):
    e = sm.cell(r, 1).value
    if not e: continue
    v = [sm.cell(r, c).value for c in range(3, 18)]
    if any(x is None for x in v): raise SystemExit(f'Missing value for {e}: recalculate and save the workbook first')
    d = {'entity': e, 'id': slug(e), 'region': sm.cell(r, 2).value}
    d.update({k: round(float(x), 1) for k, x in zip(keys, v[:12])})
    d['regulation'] = round(float(v[12]), 1); d['innovation'] = round(float(v[13]), 1); d['composite'] = round(float(v[14]), 1)
    rows.append(d)
rows.sort(key=lambda d: -d['composite'])
for i, d in enumerate(rows): d['rank'] = i + 1
sub_key = {n.split('. ', 1)[1].replace('Talent & skills infrastructure', 'Talent & skills infrastructure'): k for n, k in zip(names, keys)}
ev = []
for row in el.iter_rows(min_row=2, values_only=True):
    if not row[0]: continue
    c, sub, pillar, typ, score, raw, just, source, date = row[:9]
    j = str(just or '')
    ev.append({'entity': c, 'id': slug(c), 'indicator': sub, 'key': sub_key.get(sub), 'pillar': pillar, 'type': typ,
               'score': score, 'raw': raw, 'justification': re.sub(r'^PROPOSED [0-9.]+( \([^)]*\))?\.\s*', '', j),
               'proposed': j.startswith('PROPOSED'), 'low_confidence': bool(re.search(r'low confidence|confidence: low', j, re.I)),
               'source': source, 'accessed': str(date) if date else None})
meta = {'indicators': [{'key': k, 'name': n, 'pillar': 'Regulation' if i < 6 else 'Innovation'} for i, (k, n) in enumerate(zip(keys, names))],
        'status': 'proposed', 'exported_from': os.path.basename(src)}
json.dump({'meta': meta, 'scores': rows}, open(os.path.join(out, 'scores.json'), 'w'), ensure_ascii=False, indent=1)
json.dump(ev, open(os.path.join(out, 'evidence.json'), 'w'), ensure_ascii=False)
with open(os.path.join(out, 'laidlaw-index-scores.csv'), 'w', newline='') as f:
    w = csv.writer(f); w.writerow(['rank', 'entity', 'region'] + names + ['Regulation pillar (0-50)', 'Innovation pillar (0-50)', 'Composite (0-100)'])
    for d in rows: w.writerow([d['rank'], d['entity'], d['region']] + [d[k] for k in keys] + [d['regulation'], d['innovation'], d['composite']])
with open(os.path.join(out, 'laidlaw-index-evidence.csv'), 'w', newline='') as f:
    w = csv.writer(f); w.writerow(['entity', 'indicator', 'pillar', 'score', 'raw value', 'justification', 'source', 'accessed', 'low confidence'])
    for x in ev: w.writerow([x['entity'], x['indicator'], x['pillar'], x['score'], x['raw'], x['justification'], x['source'], x['accessed'], x['low_confidence']])
print(len(rows), 'entities,', len(ev), 'evidence rows,', sum(x['low_confidence'] for x in ev), 'low confidence,', sum(1 for x in ev if x['key'] is None), 'unmatched')
