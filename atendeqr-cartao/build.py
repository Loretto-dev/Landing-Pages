"""PDF final do cartão atendeQR (Elivelton, Mariana). 90 x 50 mm, sangria 3 mm.
Mesmo padrão do cartão da Ana Beatriz: frente escura com a marca no centro, símbolo NFC
no canto e faixa do grafismo; verso claro com nome, cargo e QR "Aproxime ou escaneie".
Uso: python3 build.py [pessoa] [URL_DO_QR]     (pessoa: elivelton, o padrão, ou mariana)
Gera: cartao-<pessoa>-grafica.pdf (sangria + marcas de corte) e cartao-<pessoa>-sangria.pdf (sem marcas).
A arte é a mesma para todos; só mudam nome, cargo e o endereço do QR."""
import os, sys, segno
from reportlab.pdfgen import canvas
from reportlab.lib.units import mm
from reportlab.lib.colors import CMYKColor, Color
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.graphics import renderPDF
from svglib.svglib import svg2rlg
from reportlab.graphics import shapes
shapes.STATE_DEFAULTS.update(fontName="FigM", fillColor=CMYKColor(0, 0, 0, 1), strokeColor=CMYKColor(0, 0, 0, 1))
# padrões do svglib em CMYK e com fonte embutida (sem Times nem RGB no PDF)

os.chdir(os.path.dirname(os.path.abspath(__file__)))
PESSOAS = {
    "elivelton": dict(nome=("Elivelton A.", "Viveiro"), cargo=("Especialista em", "Tecnologia Empresarial"),
                      url="https://atendeqr.site/elivelton", arq="atendeqr", titulo="Elivelton A. Viveiro"),
    "mariana": dict(nome=("Mariana Junqueira", "Munhoz"), cargo=("Especialista em", "Planejamento Empresarial"),
                    url="https://atendeqr.site/mariana", arq="mariana", titulo="Mariana Junqueira Munhoz"),
}
args = sys.argv[1:]
KEY = args.pop(0) if args and args[0] in PESSOAS else "elivelton"
P = PESSOAS[KEY]
URL = args[0] if args else P["url"]
for n, f in (("Bric", "BricolageGrotesque-ExtraBold"), ("FigM", "Figtree-Medium"),
             ("FigS", "Figtree-SemiBold"), ("FigB", "Figtree-Bold")):
    pdfmetrics.registerFont(TTFont(n, f"fonts/{f}.ttf"))

K = lambda c, m, y, k: CMYKColor(c, m, y, k)
PETROLEO = K(.85, .50, .45, .65); MANGA = K(0, .45, .85, 0); TURQUESA = K(.70, 0, .35, 0)
NUVEM = K(0, .015, .035, 0); WHITE = K(0, 0, 0, 0); MANGA_ESC = K(.10, .65, 1, .35)
ARDOSIA = K(.70, .40, .40, .40); BLACK = K(0, 0, 0, 1)
SVG_CMYK = {"#0b2a33": PETROLEO, "#ff9f2e": MANGA, "#2ec4b6": TURQUESA, "#0f8b7f": TURQUESA,
            "#fbf8f4": NUVEM}

BLEED = 3*mm; TW, TH = 90*mm, 50*mm
W, H = TW + 2*BLEED, TH + 2*BLEED
STRIP = 5*mm                                  # faixa do grafismo visível depois do corte


def recolor(node, force=None):
    """Troca as cores RGB do SVG pelas CMYK da marca (ou por uma cor única)."""
    for attr in ("fillColor", "strokeColor"):
        col = getattr(node, attr, None)
        if isinstance(col, Color) and not isinstance(col, CMYKColor):
            setattr(node, attr, force or SVG_CMYK.get(col.hexval().replace("0x", "#").lower(), col))
    for ch in getattr(node, "contents", []) or []:
        recolor(ch, force)


def svg(c, path, x, y, h, force=None):
    """Desenha o SVG vetorial com altura h, canto inferior esquerdo em (x, y)."""
    d = svg2rlg(path); recolor(d, force)
    s = h / d.height
    c.saveState(); c.translate(x, y); c.scale(s, s); renderPDF.draw(d, c, 0, 0); c.restoreState()
    return d.width * s


def text(c, x, y, s, font, size, col, track=0.0, align="l"):
    w = pdfmetrics.stringWidth(s, font, size) + track*size*(len(s)-1)
    if align == "c": x -= w/2
    t = c.beginText(x, y); t.setFont(font, size); t.setFillColor(col); t.setCharSpace(track*size); t.textOut(s); c.drawText(t)


def strip(c, ox, oy):
    """Faixa do grafismo (a mesma da página de links): laranja com o símbolo repetido em petróleo."""
    sh = BLEED + STRIP; u = STRIP/64           # 64 unidades = altura da faixa na página
    c.setFillColor(MANGA); c.rect(ox, oy, W, sh, stroke=0, fill=1)
    c.saveState(); p = c.beginPath(); p.rect(ox, oy, W, sh); c.clipPath(p, stroke=0, fill=0)
    x = ox + W/2 - 23*u - 46*u*20               # um símbolo exatamente no centro
    while x < ox + W:
        svg(c, "assets/simbolo_fundo-claro.svg", x + 8*u, oy + BLEED + 17*u, 30*u, force=PETROLEO)
        x += 46*u
    c.restoreState()


def nfc(c, x0, ytop, col):
    s = .1*mm
    c.setStrokeColor(col); c.setLineWidth(3.2*s); c.setLineCap(1)
    cx, cy = x0 + 2*s, ytop - 32*s
    for r in (12, 22, 32, 42):
        c.arc(cx - r*s, cy - r*s, cx + r*s, cy + r*s, -38, 76)


def front(c, ox, oy):
    c.setFillColor(PETROLEO); c.rect(ox, oy, W, H, stroke=0, fill=1)
    lh = 13*mm                                    # logo horizontal centralizado na área acima da faixa
    lw = 474/126*lh; sb = BLEED + STRIP
    svg(c, "assets/logo-horizontal_fundo-escuro.svg", ox + (W-lw)/2, oy + sb + (H-sb-lh)/2, lh)
    nfc(c, ox + W - BLEED - 9.5*mm, oy + H - BLEED - 5.5*mm, NUVEM)
    strip(c, ox, oy)


def back(c, ox, oy):
    c.setFillColor(NUVEM); c.rect(ox, oy, W, H, stroke=0, fill=1)
    X = lambda v: ox + BLEED + v*mm                # mm a partir do corte esquerdo
    Y = lambda v: oy + H - BLEED - v*mm            # mm a partir do corte superior
    L = 6.5
    text(c, X(L), Y(13.6), P["nome"][0], "Bric", 13.5, PETROLEO, -0.01)
    text(c, X(L), Y(18.9), P["nome"][1], "Bric", 13.5, PETROLEO, -0.01)
    text(c, X(L), Y(23.6), P["cargo"][0], "FigS", 7.4, MANGA_ESC)
    text(c, X(L), Y(26.9), P["cargo"][1], "FigS", 7.4, MANGA_ESC)
    c.setFillColor(MANGA); c.rect(X(L), Y(30.1), 4.7*mm, .3*mm, stroke=0, fill=1)
    text(c, X(L), Y(33.4), "ATENDEQR", "FigB", 5.6, PETROLEO, 0.16)
    text(c, X(L), Y(36.7), "atendeqr.site", "FigM", 6.2, ARDOSIA, 0.02)
    # QR
    ts = 19.5; tx = 90 - 6.5 - ts; ty = 10.2
    c.setFillColor(WHITE); c.roundRect(X(tx), Y(ty+ts), ts*mm, ts*mm, 1.2*mm, stroke=0, fill=1)
    m = [list(r) for r in segno.make(URL, error="m", micro=False).matrix]; n = len(m)
    pad = 1.8; u = (ts - 2*pad)/n; c.setFillColor(PETROLEO)
    for r, row in enumerate(m):
        k = 0
        while k < n:
            if row[k]:
                s0 = k
                while k < n and row[k]: k += 1
                c.rect(X(tx+pad+s0*u), Y(ty+pad+(r+1)*u), (k-s0)*u*mm+.05, u*mm+.05, stroke=0, fill=1)
            else: k += 1
    text(c, X(tx+ts/2), Y(ty+ts+3.2), "APROXIME OU ESCANEIE", "FigB", 4.2, MANGA_ESC, 0.08, "c")
    strip(c, ox, oy)


def make(path, with_marks):
    M = 7*mm if with_marks else 0
    c = canvas.Canvas(path, pagesize=(W+2*M, H+2*M), initialFontName="FigM")
    c.setTitle("Cartão NFC - atendeQR - " + P["titulo"])
    for page in (front, back):
        page(c, M, M)
        if with_marks:
            c.setStrokeColor(BLACK); c.setLineWidth(.25)
            l, r, b, t = M+BLEED, M+BLEED+TW, M+BLEED, M+BLEED+TH
            g, ln = 1.0*mm, 4.0*mm             # distância após a sangria e comprimento da marca
            for x in (l, r):
                c.line(x, M-g-ln, x, M-g); c.line(x, M+H+g, x, M+H+g+ln)
            for y in (b, t):
                c.line(M-g-ln, y, M-g, y); c.line(M+W+g, y, M+W+g+ln, y)
        c.setTrimBox((M+BLEED, M+BLEED, M+BLEED+TW, M+BLEED+TH)); c.setBleedBox((M, M, M+W, M+H))
        c.showPage()
    c.save()


make(f"cartao-{P['arq']}-grafica.pdf", True)
make(f"cartao-{P['arq']}-sangria.pdf", False)
print("ok", URL)
