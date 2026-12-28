#!/usr/bin/env python3
"""Pack the gallery's hearts into one big heart by popularity, for /statistik-2026/.

    python3 scripts/analytics/pack_hearts.py hearts_daily.csv > src/lib/data/statistics-2026.json

hearts_daily.csv holds daily totals per heart (columns day, heart, page_views, pdf_downloads,
pdf_downloads_alone), summed from the BigQuery export; it is not in the repository. Needs numpy and
the repository's history (for the day a heart was added). Only hearts in the gallery now are kept.
"""
import collections, csv, json, os, subprocess, sys
import numpy as np

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
N = 1024           # the packing grid
CX, CY = 512, 500  # where the big heart's square has its centre
W, H = 1000, 930   # the drawing ($lib/pages/StatisticsPage)

def gauge(x, y):
    """How many times the unit heart (a square of half side 1, two half circles) must grow to hold (x, y)."""
    u, v = (x + y) / 2 ** .5, (y - x) / 2 ** .5
    g = np.maximum(abs(u), abs(v))
    with np.errstate(divide='ignore', invalid='ignore'):
        for w in (u, v):   # the discs centred one step up each side
            g = np.where(w < 0, np.minimum(g, (u * u + v * v) / (-2 * w)), g)
    return g

def pack(*measures):
    """For each measure, [(x, y, r)]: areas in proportion to it, every measure with the same total area.
    A heart has one place in all of them, with room for its largest size, so that changing the measure
    only makes it grow or shrink. Largest first, each as deep inside the big heart as it fits."""
    sizes = [[max((0.6 * 285 ** 2 * v / sum(m)) ** .5, 2.6) for v in m] for m in measures]
    r = [max(q) for q in zip(*sizes)]
    yy, xx = np.mgrid[0:N, 0:N].astype(float)
    big = gauge(xx - CX, yy - CY)
    t = np.linspace(0, 2 * np.pi, 28, endpoint=False)
    rim = np.stack([np.cos(t), np.sin(t)]) / gauge(np.cos(t), np.sin(t))
    taken = np.zeros((N, N)); out = [None] * len(r)
    for i in sorted(range(len(r)), key=lambda i: -r[i]):
        size = r[i] + 1.3
        m = int(size * 1.75) + 2
        oy, ox = np.mgrid[-m:m + 1, -m:m + 1].astype(float)
        mask = gauge(ox, oy) <= size
        pad = np.zeros((N, N)); pad[:2 * m + 1, :2 * m + 1] = mask
        # overlap[y, x]: pixels in common when the heart's centre is at (x, y)
        overlap = np.fft.irfft2(np.fft.rfft2(taken) * np.conj(np.fft.rfft2(pad)), (N, N))
        overlap = np.roll(overlap, (m, m), (0, 1))
        cost = np.zeros((N, N))
        for a, b in (rim * r[i]).round().astype(int).T:
            cost = np.maximum(cost, np.roll(big, (-b, -a), (0, 1)))
        cost = np.where(overlap < .5, cost + big * 1e-3, 1e9)
        cost[:m] = cost[-m:] = cost[:, :m] = cost[:, -m:] = 1e9
        y, x = np.unravel_index(cost.argmin(), cost.shape)
        taken[y - m:y + m + 1, x - m:x + m + 1] += mask
        out[i] = (int(x), int(y), r[i])
    left = min(x - 1.7071 * q for x, y, q in out); right = max(x + 1.7071 * q for x, y, q in out)
    top = min(y - 1.7071 * q for x, y, q in out); bottom = max(y + 1.4142 * q for x, y, q in out)
    s = min((W - 10) / (right - left), (H - 10) / (bottom - top))
    return [[(round(W / 2 + (x - (left + right) / 2) * s, 1), round(H / 2 + (y - (top + bottom) / 2) * s, 1),
              round(q * s, 2)) for (x, y, _), q in zip(out, m)] for m in sizes]

def added():
    """{heart: the day its file first came to main, as YYYYMMDD}."""
    log = subprocess.run(['git', '-C', ROOT, 'log', '--reverse', '--diff-filter=A', '--format=@%ad',
                          '--date=format:%Y%m%d', '--name-only', '--', 'static/hearts/*.svg'],
                         capture_output=True, text=True, check=True).stdout
    out, day = {}, None
    for line in log.split('\n'):
        if line.startswith('@'): day = line[1:]
        elif line: out.setdefault(line.split('/')[-1][:-4], day)
    return out

def main():
    ids = list(json.load(open(os.path.join(ROOT, 'src/lib/data/heart-cards.json'), encoding='utf-8')))
    n = collections.defaultdict(collections.Counter); days = set()
    for r in csv.DictReader(open(sys.argv[1], encoding='utf-8')):
        days.add(r['day'])
        for f in ('page_views', 'pdf_downloads', 'pdf_downloads_alone'):
            n[r['heart']][f] += int(r[f])
    iso = lambda d: f'{d[:4]}-{d[4:6]}-{d[6:]}'
    since, first = added(), min(days)
    by_downloads, by_views = pack([n[i]['pdf_downloads'] for i in ids], [n[i]['page_views'] for i in ids])
    rows = []
    for i, (x, y, d), (_, _, v) in zip(ids, by_downloads, by_views):
        row = dict(id=i, downloads=n[i]['pdf_downloads'], alone=n[i]['pdf_downloads_alone'], views=n[i]['page_views'],
                   x=x, y=y, byDownloads=d, byViews=v)
        if since.get(i, '0') > first: row['added'] = iso(since[i])
        rows.append('    ' + json.dumps(row))
    print('{\n  "first": "%s",\n  "last": "%s",\n  "hearts": [\n%s\n  ]\n}' % (iso(first), iso(max(days)), ',\n'.join(rows)))

if __name__ == '__main__':
    main()
