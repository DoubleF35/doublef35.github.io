"""Rigenera il logo in tutti i formati.  python3 tools/logo.py
Una F fatta di box, come la hero; il braccio in mezzo e' la rotta."""
from PIL import Image, ImageDraw
import os
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
CELLS = [(0, y, 0) for y in range(5)] + [(x, 0, 0) for x in (1, 2, 3)] + [(x, 2, 1) for x in (1, 2)]
INK, ROUTE = '#ffffff', '#ff4fae'

def png(size, cell, gap, radius=0.22, bg='#000000'):
    """cell e gap in pixel interi: cosi' i bordi restano netti anche a 16 px"""
    im = Image.new('RGBA', (size, size), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    if radius:
        big = Image.new('L', (size * 8, size * 8), 0); ImageDraw.Draw(big).rounded_rectangle((0, 0, size * 8 - 1, size * 8 - 1), size * 8 * radius, fill=255)
        im.paste(Image.new('RGBA', (size, size), bg), (0, 0), big.resize((size, size), Image.LANCZOS))
    else: d.rectangle((0, 0, size, size), fill=bg)
    w, h = 4 * cell + 3 * gap, 5 * cell + 4 * gap; x0, y0 = (size - w + 1) // 2, (size - h) // 2
    for x, y, r in CELLS:
        a, b = x0 + x * (cell + gap), y0 + y * (cell + gap)
        d.rectangle((a, b, a + cell - 1, b + cell - 1), fill=ROUTE if r else INK)
    return im

def svg(bg=True, s=32, cell=4, gap=1):
    w, h = 4 * cell + 3 * gap, 5 * cell + 4 * gap
    if bg: x0, y0, box = (s - w + 1) // 2, (s - h) // 2, f'0 0 {s} {s}'
    else: x0, y0, box = 0, 0, f'0 0 {w} {h}'
    path = lambda r: ''.join(f'M{x0 + x * (cell + gap)} {y0 + y * (cell + gap)}h{cell}v{cell}h-{cell}z' for x, y, q in CELLS if q == r)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box}">' + (f'<rect width="{s}" height="{s}" rx="7" fill="#000"/>' if bg else '')
            + f'<path fill="{INK}" d="{path(0)}"/><path fill="{ROUTE}" d="{path(1)}"/></svg>')

if __name__ == '__main__':
    o = lambda n: os.path.join(R, n)
    open(o('favicon.svg'), 'w').write(svg())
    open(o('assets/logo.svg'), 'w').write(svg(False))
    ico = [png(16, 2, 1, .2), png(32, 4, 1), png(48, 6, 1)]
    ico[2].save(o('favicon.ico'), sizes=[(16, 16), (32, 32), (48, 48)], append_images=ico[:2])
    png(96, 12, 3).save(o('favicon-96x96.png'))
    png(180, 20, 5, 0).convert('RGB').save(o('apple-touch-icon.png'))
    png(192, 20, 5, 0).convert('RGB').save(o('icon-192.png'))
    png(512, 54, 13, 0).convert('RGB').save(o('icon-512.png'))
