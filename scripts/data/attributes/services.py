"""Water, toilets and cooking by country (v0.94.0): the WHO/UNICEF Joint Monitoring Programme's and the WHO's figures, from
the World Bank's open data, fetched by fetch_services.mjs into services_wb.json.

    python3 -I scripts/data/attributes/services.py          (updates public/data/attributes/countries.json in place)
    python3 -I scripts/data/attributes/services.py --check  (CI: the file holds these figures)

build_attributes.py calls fields() and values() too, so a full rebuild gives the same file.
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '../../../public/data/attributes/countries.json')
SOURCE = 'WHO/UNICEF Joint Monitoring Programme, via World Bank Open Data'
COOKING = 'World Health Organization, via World Bank Open Data'
LICENSE = 'CC BY 4.0'
AFTER = 'mobile_per_100'
YEARS = 'The latest figure of each country, 2019 or later; most are of the year shown.'
# id: label (en, es), higherIs, source, note
F = {
    'water_safe_pct': ('Safe drinking water at home', 'Agua potable segura en casa', 'good', SOURCE,
                       'Safely managed water: at home, there when needed, and free of germs and harmful chemicals. Many countries do not measure it. '),
    'water_basic_pct': ('Basic drinking water nearby', 'Agua potable básica cerca', 'good', SOURCE,
                        'A protected source (a tap, a covered well, a rain tank) within a round trip of 30 minutes, the queue included. '),
    'toilet_safe_pct': ('Safe toilets', 'Baños seguros', 'good', SOURCE,
                        'A toilet not shared with other homes whose waste is treated or buried safely. Many countries do not measure it. '),
    'toilet_basic_pct': ('Basic toilets', 'Baños básicos', 'good', SOURCE,
                         'A toilet that keeps people away from the waste, not shared with other homes, wherever the waste goes after. '),
    'no_toilet_pct': ('People with no toilet at all', 'Personas sin ningún baño', 'bad', SOURCE,
                      'Open defecation: in fields, bushes, on beaches or in water. '),
    'clean_cooking_pct': ('Clean cooking', 'Cocina limpia', 'good', COOKING,
                          'People who cook mostly with electricity, gas, biogas or alcohol, not with wood, charcoal, dung, coal or paraffin. '),
}


def load():
    with open(os.path.join(HERE, 'services_wb.json'), encoding='utf-8') as fh:
        return json.load(fh)


def fields():
    data = load()['data']
    out = {}
    for fid, (en, es, higher, source, note) in F.items():
        years = [y for _, y in data[fid].values()]
        out[fid] = {'label_en': en, 'label_es': es, 'group': 'people', 'type': 'number', 'unit': '% of population', 'year': max(set(years), key=years.count),
                    'scale': 'linear', 'higherIs': higher, 'unit_es': '% de la población', 'source': source, 'license': LICENSE, 'note': note + YEARS}
    return out


def values():
    """{ISO: {field: value}}"""
    out = {}
    for fid, rows in load()['data'].items():
        for iso, (v, _) in rows.items():
            out.setdefault(iso, {})[fid] = int(v) if v == int(v) else v
    return out


def merge(countries):
    """The fields after the phones, and each country's values, in a countries.json already built."""
    new = fields()
    fs = {}
    for k, v in countries['fields'].items():
        if k in new:
            continue
        fs[k] = v
        if k == AFTER:
            fs.update(new)
    assert all(k in fs for k in new), AFTER
    vals = values()
    for iso, row in countries['data'].items():
        got = {**{k: v for k, v in row.items() if k not in new}, **vals.get(iso, {})}
        countries['data'][iso] = {k: got[k] for k in fs if k in got}
    countries['fields'] = fs
    return countries


if __name__ == '__main__':
    with open(OUT, encoding='utf-8') as fh:
        text = fh.read()
    res = json.dumps(merge(json.loads(text)), ensure_ascii=False, separators=(',', ':'))
    if '--check' in sys.argv:
        if res != text:
            sys.exit('countries.json does not hold the figures of services_wb.json: run python3 -I scripts/data/attributes/services.py')
        print('ok: water, toilets and cooking of', len(values()), 'countries')
    else:
        with open(OUT, 'w', encoding='utf-8') as fh:
            fh.write(res)
        print('wrote', os.path.normpath(OUT))
