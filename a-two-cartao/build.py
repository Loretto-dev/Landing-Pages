"""Cartões NFC A/TWO Produções (Aline e Audair). 85 x 54 mm, sangria 3 mm.
Uso: python3 build.py [URL_DO_QR]
Gera, para cada pessoa: cartao-<slug>-grafica.pdf (sangria + marcas de corte) e cartao-<slug>-sem-marcas.pdf.
Frente igual nos dois (marca A/TWO); verso com nome, função, contatos e QR."""
import sys, segno
from reportlab.pdfgen import canvas
from reportlab.lib.units import mm
from reportlab.lib.colors import CMYKColor
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

URL = sys.argv[1] if len(sys.argv) > 1 else "https://a-two-producoes.vercel.app"
for w in (300, 400, 500, 600):
    pdfmetrics.registerFont(TTFont(f"IT{w}", f"fonts/InterTight-{w}.ttf"))

K = lambda c, m, y, k: CMYKColor(c, m, y, k)
WINE = K(0, .77, .84, .55)      # #731A12
RUST = K(0, .62, .84, .29)      # #B4451D
FLAME = K(0, .65, .85, 0)       # #F0662F (tom do logotipo)
BLACK = K(.30, .80, .70, .90)   # #0D0202 preto quente (tinta total 270%)
CREAM = K(0, .03, .06, .04)     # #F4ECE6
MUTE = K(0, .15, .18, .25)      # #C7B3AA
WHITE = K(0, 0, 0, 0)
REG = K(1, 1, 1, 1)

PEOPLE = [
    dict(slug="aline", nome="Aline", funcao="Sócia-fundadora", area="FOTOGRAFIA · FILMES · STORYMAKER"),
    dict(slug="audair", nome="Audair", funcao="Sócio-fundador", area="FILMES · DRONE · EDIÇÃO"),
]
FONE = "(16) 99965-3784"
SITE = "atwoaudiovisual.com.br"
IGS = "@atwo.eventos  ·  @atwo.corporativo"

BLEED = 3 * mm; TW, TH = 85 * mm, 54 * mm
W, H = TW + 2 * BLEED, TH + 2 * BLEED
# coordenadas em mm a partir do canto superior esquerdo do CORTE
X = lambda ox, v: ox + BLEED + v * mm
Y = lambda oy, v: oy + BLEED + (54 - v) * mm


def text(c, x, y, s, font, size, col, track=0.0, align="l"):
    w = pdfmetrics.stringWidth(s, font, size) + track * size * (len(s) - 1)
    if align == "c": x -= w / 2
    if align == "r": x -= w
    t = c.beginText(x, y); t.setFont(font, size); t.setFillColor(col); t.setCharSpace(track * size); t.textOut(s); c.drawText(t)
    return w


def wordmark(c, cx, y, size, col):
    """A/TWO com espaçamento largo, barra mais fina (como no manual)."""
    parts = [("A", "IT400"), ("/", "IT300"), ("T", "IT400"), ("W", "IT400"), ("O", "IT400")]
    tr = .09 * size
    total = sum(pdfmetrics.stringWidth(s, f, size) for s, f in parts) + tr * (len(parts) - 1)
    x = cx - total / 2
    for s, f in parts:
        text(c, x, y, s, f, size, col); x += pdfmetrics.stringWidth(s, f, size) + tr


def nfc(c, cx, cy, s, col):
    c.setStrokeColor(col); c.setLineWidth(.55 * s); c.setLineCap(1)
    for r in (1.2, 2.2, 3.2):
        c.arc(cx - r * s, cy - r * s, cx + r * s, cy + r * s, -40, 80)
    c.setFillColor(col); c.circle(cx, cy, .45 * s, stroke=0, fill=1)


def front(c, ox, oy, p):
    c.setFillColor(WINE); c.rect(ox, oy, W, H, stroke=0, fill=1)
    # "A/" gigante sangrando no canto inferior direito (grafismo do manual), sem transparência
    text(c, X(ox, 38), Y(oy, 66), "A/", "IT300", 175, K(0, .70, .84, .44))
    L = 6.5
    parts = [("A", "IT400"), ("/", "IT300"), ("T", "IT400"), ("W", "IT400"), ("O", "IT400")]
    x = X(ox, L); sz = 27
    for s, f in parts:
        text(c, x, Y(oy, 25), s, f, sz, FLAME); x += pdfmetrics.stringWidth(s, f, sz) + .09 * sz
    text(c, X(ox, L + .4), Y(oy, 31.5), "PRODUÇÕES", "IT500", 6, CREAM, .42)
    text(c, X(ox, L + .4), Y(oy, 47.5), "CINEMA COMO OLHAR.", "IT400", 5.2, CREAM, .3)
    nfc(c, X(ox, 78), Y(oy, 7.5), 1.15 * mm, CREAM)


def back(c, ox, oy, p):
    c.setFillColor(BLACK); c.rect(ox, oy, W, H, stroke=0, fill=1)
    # faixa ferrugem na base (sangra)
    c.setFillColor(RUST); c.rect(ox, oy, W, BLEED + 2.2 * mm, stroke=0, fill=1)
    L = 6.5
    wordmark_left = X(ox, L)
    # marca pequena
    parts = [("A", "IT400"), ("/", "IT300"), ("T", "IT400"), ("W", "IT400"), ("O", "IT400")]
    x = wordmark_left; sz = 8.5
    for s, f in parts:
        text(c, x, Y(oy, 10), s, f, sz, FLAME); x += pdfmetrics.stringWidth(s, f, sz) + .09 * sz
    text(c, X(ox, L), Y(oy, 22.5), p["nome"], "IT500", 21, CREAM, -.01)
    text(c, X(ox, L), Y(oy, 27.6), p["funcao"], "IT400", 7.6, FLAME)
    text(c, X(ox, L), Y(oy, 31.6), p["area"], "IT500", 4.6, MUTE, .14)
    c.setFillColor(RUST); c.rect(X(ox, L), Y(oy, 34.6), 7 * mm, .35 * mm, stroke=0, fill=1)
    text(c, X(ox, L), Y(oy, 39.4), "WhatsApp  " + FONE, "IT500", 6.6, CREAM)
    text(c, X(ox, L), Y(oy, 43.4), IGS, "IT400", 5.4, MUTE)
    text(c, X(ox, L), Y(oy, 47.2), SITE, "IT400", 5.4, MUTE)
    # QR em quadro claro
    qs = 22.5; qx, qy = 85 - L - qs, 13.5
    c.setFillColor(CREAM); c.roundRect(X(ox, qx), Y(oy, qy + qs), qs * mm, qs * mm, 1.6 * mm, stroke=0, fill=1)
    m = [list(r) for r in segno.make(URL, error="m").matrix]; n = len(m)
    pad = 2.2; u = (qs - 2 * pad) / n
    c.setFillColor(BLACK)
    for r, row in enumerate(m):
        k = 0
        while k < n:
            if row[k]:
                s0 = k
                while k < n and row[k]: k += 1
                c.rect(X(ox, qx + pad + s0 * u), Y(oy, qy + pad + (r + 1) * u), (k - s0) * u * mm + .04, u * mm + .04, stroke=0, fill=1)
            else:
                k += 1
    text(c, X(ox, qx + qs / 2), Y(oy, qy + qs + 3.6), "APROXIME OU ESCANEIE", "IT600", 4.2, FLAME, .1, "c")
    nfc(c, X(ox, qx + qs / 2), Y(oy, qy - 4.2), .8 * mm, MUTE)


def make(path, p, with_marks):
    M = 7 * mm if with_marks else 0
    c = canvas.Canvas(path, pagesize=(W + 2 * M, H + 2 * M))
    c.setTitle(f"Cartão NFC A/TWO Produções - {p['nome']}")
    for page in (front, back):
        page(c, M, M, p)
        if with_marks:
            c.setStrokeColor(REG); c.setLineWidth(.25)
            l, r, b, t = M + BLEED, M + BLEED + TW, M + BLEED, M + BLEED + TH
            g, ln = 1 * mm, 4 * mm
            for x in (l, r):
                c.line(x, M - g - ln, x, M - g); c.line(x, M + H + g, x, M + H + g + ln)
            for y in (b, t):
                c.line(M - g - ln, y, M - g, y); c.line(M + W + g, y, M + W + g + ln, y)
        c.setTrimBox((M + BLEED, M + BLEED, M + BLEED + TW, M + BLEED + TH)); c.setBleedBox((M, M, M + W, M + H))
        c.showPage()
    c.save()


for p in PEOPLE:
    make(f"cartao-{p['slug']}-grafica.pdf", p, True)
    make(f"cartao-{p['slug']}-sem-marcas.pdf", p, False)
print("ok", URL)
