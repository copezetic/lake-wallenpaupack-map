"""Share picture (docs/og.jpg) with the logo on it, and the icon sizes search engines ask for. og-base.jpg is the plain
map picture; the logo is drawn here from the same shapes as docs/logo.svg so no SVG tool is needed."""
from PIL import Image, ImageDraw, ImageFont
def logo(S):
    k = S / 120; im = Image.new('RGBA', (S * 4, S * 4), (0, 0, 0, 0)); d = ImageDraw.Draw(im); k *= 4
    P = lambda pts: [(x * k, y * k) for x, y in pts]
    d.ellipse(P([(3, 3), (117, 117)]), fill='#f7f2e6')
    d.ellipse(P([(66, 24), (94, 52)]), fill='#c2622d')
    d.polygon(P([(6, 72), (17, 58), (28, 50), (40, 52), (50, 60), (60, 47), (72, 42), (84, 47), (96, 58), (106, 64), (114, 72)]), fill='#3f5a4a')
    w = Image.new('RGBA', im.size, (0, 0, 0, 0)); ImageDraw.Draw(w).rectangle(P([(0, 72), (120, 120)]), fill='#8fa9a8')
    m = Image.new('L', im.size, 0); ImageDraw.Draw(m).ellipse(P([(3, 3), (117, 117)]), fill=255); im.paste(w, (0, 0), Image.composite(w.split()[3], Image.new('L', im.size, 0), m))
    d.polygon(P([(50, 30), (58, 44), (64, 58), (68, 74), (50, 76)]), fill='#f7f2e6', outline='#22303a', width=int(1.6 * k))
    d.polygon(P([(46, 42), (41, 58), (30, 76), (46, 76)]), fill='#f7f2e6', outline='#22303a', width=int(1.6 * k))
    d.line(P([(48, 28), (48, 78)]), fill='#22303a', width=int(2 * k))
    d.polygon(P([(26, 78), (74, 78), (69, 85), (32, 85)]), fill='#22303a')
    for y, x0, n in ((95, 24, 6), (104, 38, 4)):
        for i in range(n): d.arc(P([(x0 + i * 12, y - 3), (x0 + i * 12 + 12, y + 5)]), 200, 340, fill='#f7f2e6', width=int(2 * k))
    d.ellipse(P([(3, 3), (117, 117)]), outline='#22303a', width=int(2.4 * k))
    return im.resize((S, S), Image.LANCZOS)
if __name__ == '__main__':
    og = Image.open('og-base.jpg').convert('RGB'); d = ImageDraw.Draw(og, 'RGBA')
    d.rectangle([0, 0, 1200, 34], fill='#f1eadb')                                    # tidy the cut-off strip at the top
    d.rounded_rectangle([36, 36, 520, 226], 28, fill=(247, 242, 230, 245), outline='#22303a', width=2)
    L = logo(150); og.paste(L, (56, 56), L)
    f = lambda s, b=True: ImageFont.truetype('/System/Library/Fonts/Supplemental/Georgia Bold.ttf' if b else '/System/Library/Fonts/Supplemental/Georgia.ttf', s)
    d.text((226, 80), 'WallyMap', font=f(54), fill='#22303a'); d.text((228, 150), 'Lake Wallenpaupack in 3D', font=f(21, False), fill='#56636b')
    og.save('../docs/og.jpg', quality=86, optimize=True, progressive=True)
    big = logo(512); sq = Image.new('RGB', (512, 512), '#f1eadb'); sq.paste(big, (0, 0), big)
    for n, s in (('favicon-96.png', 96), ('favicon-48.png', 48)): logo(s * 2).resize((s, s), Image.LANCZOS).save('../docs/' + n)
    print('og.jpg and icons written')
