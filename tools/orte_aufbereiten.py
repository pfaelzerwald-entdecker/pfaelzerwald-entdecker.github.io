"""Overpass-Rohdaten → kompakte data/orte.json für die App."""
import json, re, sys
from collections import Counter

roh, ziel = sys.argv[1], sys.argv[2]
d = json.load(open(roh, encoding='utf-8'))


def kategorie(t):
    if t.get('historic') == 'castle' or (t.get('historic') == 'ruins' and t.get('ruins') == 'castle'):
        return 'burg'
    if t.get('natural') == 'peak':
        return 'gipfel'
    if t.get('tourism') in ('alpine_hut', 'wilderness_hut') or t.get('amenity') in ('restaurant', 'cafe', 'biergarten'):
        return 'huette'
    if t.get('man_made') == 'tower':
        return 'turm'
    if t.get('tourism') == 'viewpoint':
        return 'aussicht'
    if t.get('natural') == 'spring':
        return 'quelle'
    if t.get('amenity') == 'parking':
        return 'parkplatz'
    return None


orte, gesehen = [], set()
for e in d['elements']:
    t = e.get('tags', {})
    k = kategorie(t)
    if not k:
        continue
    # Unbenannte Schutzhütten/Türme/Burgen bekommen einen Ersatznamen
    name = t.get('name')
    if not name:
        if k != 'turm':
            continue
        name = 'Aussichtsturm'
    # Unbewirtschaftete Schutzhütten nur mit Namen (sonst sehr viele)
    if t.get('tourism') == 'wilderness_hut' and not t.get('name'):
        continue
    lat = e.get('lat') or e.get('center', {}).get('lat')
    lon = e.get('lon') or e.get('center', {}).get('lon')
    if lat is None:
        continue
    oid = f"{e['type'][0]}{e['id']}"
    if oid in gesehen:
        continue
    gesehen.add(oid)
    o = {'id': oid, 'k': k, 'n': name, 'lat': round(lat, 5), 'lon': round(lon, 5)}
    ele = t.get('ele')
    if ele:
        m = re.match(r'^\s*(\d+(?:[.,]\d+)?)', ele)
        if m:
            o['ele'] = round(float(m.group(1).replace(',', '.')))
    if k == 'huette':
        o['art'] = 'bewirtschaftet' if t.get('amenity') or t.get('tourism') == 'alpine_hut' else 'Schutzhütte'
    for quelle, kurz in (('opening_hours', 'oh'), ('website', 'web'), ('contact:website', 'web')):
        if t.get(quelle) and kurz not in o:
            o[kurz] = t[quelle][:200]
    # Betreiber nur, wenn Verein/Behörde (keine Privatpersonen)
    op = t.get('operator', '')
    if re.search(r'verein|PWV|naturfreunde|forst|DAV|alpenverein|club vosgien|gemeinde|stadt', op, re.I):
        o['op'] = op[:120]
    # Doppelte (gleicher Name, gleiche Art, < 150 m) zusammenfassen – Eintrag mit mehr Infos behalten
    dup = next((x for x in orte if x['k'] == k and x['n'] == name
                and abs(x['lat'] - o['lat']) < 0.0014 and abs(x['lon'] - o['lon']) < 0.002), None)
    if dup:
        if len(o) > len(dup):
            orte[orte.index(dup)] = o
        continue
    orte.append(o)

orte.sort(key=lambda o: (o['k'], o['n']))
aus = {
    'quelle': 'OpenStreetMap-Mitwirkende, ODbL 1.0 (https://www.openstreetmap.org/copyright)',
    'stand': d.get('osm3s', {}).get('timestamp_osm_base'),
    'orte': orte,
}
with open(ziel, 'w', encoding='utf-8') as f:
    json.dump(aus, f, ensure_ascii=False, separators=(',', ':'))
print(len(orte), dict(Counter(o['k'] for o in orte)))
