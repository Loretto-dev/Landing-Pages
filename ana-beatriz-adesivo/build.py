"""Gera a arte do adesivo (85 x 54 mm + 3 mm de sangria) frente e verso.
Uso: python3 build.py https://endereco-da-pagina-de-links [saida.pdf]"""
import sys, segno
from reportlab.pdfgen import canvas
from reportlab.lib.units import mm
from reportlab.lib.colors import CMYKColor, white
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

URL = sys.argv[1] if len(sys.argv) > 1 else "https://exemplo.com.br/links"
OUT = sys.argv[2] if len(sys.argv) > 2 else "adesivo-ana-beatriz.pdf"

pdfmetrics.registerFont(TTFont("Corm-B", "fonts/Cormorant_Garamond_ital_wght_0_700.ttf"))
pdfmetrics.registerFont(TTFont("Corm-I", "fonts/Cormorant_Garamond_ital_wght_1_600.ttf"))
pdfmetrics.registerFont(TTFont("Fig-M", "fonts/Figtree_wght_500.ttf"))
pdfmetrics.registerFont(TTFont("Fig-B", "fonts/Figtree_wght_700.ttf"))

WINE  = CMYKColor(0.20, 1.00, 0.95, 0.45)
GOLD  = CMYKColor(0.00, 0.20, 0.70, 0.00)
CREAM = CMYKColor(0.00, 0.08, 0.10, 0.00)
BLUSH = CMYKColor(0.00, 0.14, 0.16, 0.00)

GRAF_ALPHA = 0.11
TW, TH, BL = 85*mm, 54*mm, 3*mm
PW, PH = TW + 2*BL, TH + 2*BL
c = canvas.Canvas(OUT, pagesize=(PW, PH))
c.setTitle("Adesivo cartão NFC - Ana Beatriz Junqueira Munhoz")

def spaced(x, y, text, font, size, color, tracking=0.0, align="l"):
    w = pdfmetrics.stringWidth(text, font, size) + tracking*size*(len(text)-1)
    if align == "c": x -= w/2
    t = c.beginText(x, y); t.setFont(font, size); t.setFillColor(color); t.setCharSpace(tracking*size); t.textOut(text); c.drawText(t)

# ---------- Página 1: FRENTE (grafismo translúcido + logo) ----------
c.setFillColor(BLUSH); c.rect(0, 0, PW, PH, stroke=0, fill=1)
gh = PH; gw = gh*1290/547            # cobre a altura; recorta nas laterais
c.saveState()
p = c.beginPath(); p.rect(0, 0, PW, PH); c.clipPath(p, stroke=0, fill=0)
c.setFillAlpha(GRAF_ALPHA)
c.drawImage("grafismo.png", (PW-gw)/2 - 6*mm, 0, gw, gh)
c.restoreState()
lw = 54*mm; lh = lw*672/1554
c.drawImage("logo_transparente.png", (PW-lw)/2, (PH-lh)/2, lw, lh, mask="auto")
c.showPage()

# ---------- Página 2: VERSO ----------
c.setFillColor(WINE); c.rect(0, 0, PW, PH, stroke=0, fill=1)
left = BL + 8*mm
# QR em placa clara
tile = 26*mm; qx = PW - BL - 8*mm - tile; qy = (PH - tile)/2 + 2.2*mm
c.setFillColor(CREAM); c.roundRect(qx, qy, tile, tile, 1.6*mm, stroke=0, fill=1)
qr = segno.make(URL, error="m", micro=False); m = [list(r) for r in qr.matrix]
n = len(m); inner = tile - 2*3.2*mm; u = inner/n
c.setFillColor(WINE)
for r, row in enumerate(m):
    for k, v in enumerate(row):
        if v: c.rect(qx+3.2*mm + k*u, qy+tile-3.2*mm-(r+1)*u, u+.01, u+.01, stroke=0, fill=1)
spaced(qx+tile/2, qy-3.6*mm, "APROXIME OU ESCANEIE", "Fig-B", 4.3, GOLD, 0.16, "c")

# Texto
y = PH/2 + 8.4*mm
spaced(left, y, "Ana Beatriz", "Corm-B", 14.5, CREAM, 0.0)
spaced(left, y-5.8*mm, "Junqueira Munhoz", "Corm-B", 14.5, CREAM, 0.0)
spaced(left, y-11.2*mm, "Advogada", "Corm-I", 10.5, GOLD, 0.0)
c.setStrokeColor(GOLD); c.setLineWidth(0.5); c.line(left, y-15.0*mm, left+9*mm, y-15.0*mm)
spaced(left, y-19.2*mm, "DIREITO PREVIDENCIÁRIO", "Fig-B", 5.4, CREAM, 0.17)
spaced(left, y-23.6*mm, "OAB/SP 366.796", "Fig-M", 6.2, GOLD, 0.06)
c.showPage(); c.save()
print("ok", OUT, URL)
