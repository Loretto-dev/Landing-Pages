"""PDF final do cartão (frente minimalista + verso minimalista). 85 x 54 mm, sangria 3 mm.
Uso: python3 build.py URL_DO_QR
Gera: cartao-ana-beatriz-gráfica.pdf (sangria + marcas de corte) e cartao-ana-beatriz-sangria.pdf (sem marcas)."""
import sys, math, segno
from reportlab.pdfgen import canvas
from reportlab.lib.units import mm
from reportlab.lib.colors import CMYKColor
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

URL = sys.argv[1] if len(sys.argv) > 1 else "https://exemplo.com.br"
for n, f in (("CormB","Cormorant_Garamond_ital_wght_0_700"),("CormI","Cormorant_Garamond_ital_wght_1_600"),
             ("FigM","Figtree_wght_500"),("FigB","Figtree_wght_700")):
    pdfmetrics.registerFont(TTFont(n, f"fonts/{f}.ttf"))

K = lambda c,m,y,k: CMYKColor(c,m,y,k)
WINE=K(.20,1,.95,.45); CREAM=K(0,.06,.08,0); BLUSH=K(0,.045,.055,0); WHITE=K(0,0,0,0)
GOLDINK=K(.10,.45,1,.30); CORAL=K(0,.68,.55,0); DARK=K(.35,.85,.75,.80); GREY=K(.30,.45,.40,.50)
BLACK=K(0,0,0,1)

PX = mm/12            # 1 px do canvas de design = 1/12 mm
BLEED = 3*mm; TW, TH = 85*mm, 54*mm
W, H = 1092*PX, 720*PX   # arte com sangria
PT = 12*PX/ (mm/ (72/25.4)) if False else None
pt = lambda px: px*PX*72/25.4/ (72/25.4) * 0 + px*0.2362  # px do design -> pontos de fonte (px/12 mm * 2.8346)

def strip(c, ox, oy):
    c.saveState()
    p = c.beginPath(); p.rect(ox, oy, W, 84*PX); c.clipPath(p, stroke=0, fill=0)
    c.drawImage("assets/grafismo.png", ox-99*PX, oy+84*PX+231*PX-547*PX, 1290*PX, 547*PX)
    c.restoreState()

def text(c, x, y, s, font, size, col, track=0.0, align="l"):
    w = pdfmetrics.stringWidth(s, font, size) + track*size*(len(s)-1)
    if align=="c": x -= w/2
    t = c.beginText(x, y); t.setFont(font, size); t.setFillColor(col); t.setCharSpace(track*size); t.textOut(s); c.drawText(t)

def front(c, ox, oy):
    c.setFillColor(WINE); c.rect(ox, oy, W, H, stroke=0, fill=1)
    fh = 380*PX; fw = fh*648/1029
    c.drawImage("assets/fenix.png", ox+(W-fw)/2, oy+(720-155-380)*PX, fw, fh, mask="auto")
    # símbolo NFC (canto superior direito)
    s = 54/46*PX; x0 = ox+(1092-104-54)*PX; ytop = oy+(720-72)*PX
    c.setStrokeColor(CREAM); c.setLineWidth(3.2*s); c.setLineCap(1)
    for r in (12,22,32,42):
        cx = x0+2*s; cy = ytop-32*s
        c.arc(cx-r*s, cy-r*s, cx+r*s, cy+r*s, -38, 76)
    strip(c, ox, oy)

def back(c, ox, oy):
    c.setFillColor(BLUSH); c.rect(ox, oy, W, H, stroke=0, fill=1)
    X = lambda px: ox+px*PX; Y = lambda py: oy+(720-py)*PX
    text(c, X(100), Y(245), "Ana Beatriz", "CormB", pt(54), WINE)
    text(c, X(100), Y(300), "Junqueira Munhoz", "CormB", pt(54), WINE)
    text(c, X(100), Y(358), "Advogada", "CormI", pt(34), GOLDINK)
    c.setFillColor(CORAL); c.rect(X(100), Y(390), 56*PX, 2*PX, stroke=0, fill=1)
    text(c, X(100), Y(430), "DIREITO PREVIDENCIÁRIO", "FigB", 5.6, DARK, 0.16)
    text(c, X(100), Y(470), "OAB/SP 366.796", "FigM", 6.2, GREY, 0.04)
    # QR
    tx, ty, ts = 762, 206, 230
    c.setFillColor(WHITE); c.roundRect(X(tx), Y(ty+ts), ts*PX, ts*PX, 14*PX, stroke=0, fill=1)
    m = [list(r) for r in segno.make(URL, error="m", micro=False).matrix]; n = len(m)
    inner = ts-44; u = inner/n; c.setFillColor(WINE)
    for r,row in enumerate(m):
        k = 0
        while k < n:
            if row[k]:
                s0 = k
                while k < n and row[k]: k += 1
                c.rect(X(tx+22+s0*u), Y(ty+22+(r+1)*u), (k-s0)*u*PX+.05, u*PX+.05, stroke=0, fill=1)
            else: k += 1
    text(c, X(tx+ts/2), Y(463), "APROXIME OU ESCANEIE", "FigB", 4.2, GOLDINK, 0.08, "c")
    strip(c, ox, oy)

def marks(c, ox, oy):
    c.setStrokeColor(BLACK); c.setLineWidth(.25)
    l, r, b, t = ox+BLEED, ox+BLEED+TW, oy+BLEED, oy+BLEED+TH
    for x in (l, r):
        c.line(x, oy-0, x, oy-0)  # placeholder para clareza
        c.line(x, b-3.5*mm-3*mm, x, b-3.5*mm); c.line(x, t+3.5*mm, x, t+3.5*mm+3*mm)
    for y in (b, t):
        c.line(l-3.5*mm-3*mm, y, l-3.5*mm, y); c.line(r+3.5*mm, y, r+3.5*mm+3*mm, y)

def make(path, with_marks):
    M = 7*mm if with_marks else 0
    pw, ph = W+2*M, H+2*M
    c = canvas.Canvas(path, pagesize=(pw, ph), initialFontName='FigM'); c.setTitle("Cartão NFC - Ana Beatriz Junqueira Munhoz")
    for page in (front, back):
        page(c, M, M)
        if with_marks:
            marks(c, M-0, M-0) if False else None
            c.setStrokeColor(BLACK); c.setLineWidth(.25)
            l, r, b, t = M+BLEED, M+BLEED+TW, M+BLEED, M+BLEED+TH
            g, ln = 1.0*mm, 4.0*mm      # distância após a sangria e comprimento da marca
            lo, hi, ro, to = M-g, M, 0, 0
            for x in (l, r):
                c.line(x, M-g-ln+0, x, M-g)             # inferior
                c.line(x, M+H+g, x, M+H+g+ln)           # superior
            for y in (b, t):
                c.line(M-g-ln, y, M-g, y)               # esquerda
                c.line(M+W+g, y, M+W+g+ln, y)           # direita
        try:
            c.setTrimBox((M+BLEED, M+BLEED, M+BLEED+TW, M+BLEED+TH)); c.setBleedBox((M, M, M+W, M+H))
        except Exception: pass
        c.showPage()
    c.save()

make("cartao-ana-beatriz-grafica.pdf", True)
make("cartao-ana-beatriz-sangria.pdf", False)
print("ok", URL)
