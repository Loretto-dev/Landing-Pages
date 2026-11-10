"""Arte do cartão NFC Aproxima by Bravonte Connect: 85 x 54 mm, sangria 3 mm, frente + verso com QR.
Uso: python3 cartao.py pedido.json saida_dir
pedido.json: {slug, url, nome, cargo, empresa, registro, cores:{fundo,destaque}, logo (caminho opcional)}
Gera: <saida>/cartao-<slug>-grafica.pdf (marcas de corte), -sangria.pdf e previews PNG (se pdftoppm existir).
Cores RGB convertidas de forma simples para CMYK: a gráfica deve conferir a prova."""
import sys, json, os, subprocess
import segno
from reportlab.pdfgen import canvas
from reportlab.lib.units import mm
from reportlab.lib.colors import CMYKColor, Color
from reportlab.pdfbase import pdfmetrics
from reportlab.lib.utils import ImageReader

cfg = json.load(open(sys.argv[1], encoding="utf-8"))
out = sys.argv[2]; os.makedirs(out, exist_ok=True)

def rgb(h, d):
    h = (h or d).lstrip("#")
    if len(h) != 6: h = d.lstrip("#")
    return tuple(int(h[i:i+2], 16)/255 for i in (0, 2, 4))
def cmyk(t):
    r, g, b = t; k = 1-max(r, g, b)
    if k >= 1: return CMYKColor(0, 0, 0, 1)
    return CMYKColor((1-r-k)/(1-k), (1-g-k)/(1-k), (1-b-k)/(1-k), k)
def lum(t): return .299*t[0]+.587*t[1]+.114*t[2]

c0 = cfg.get("cores") or {}
BG = rgb(c0.get("fundo"), "#0C1B33"); AC = rgb(c0.get("destaque"), "#2EE6B8")
fg_on_bg = (1, 1, 1) if lum(BG) < .6 else (.1, .1, .1)
BG_K, AC_K, FG_K, WHITE, BLACK = cmyk(BG), cmyk(AC), cmyk(fg_on_bg), CMYKColor(0, 0, 0, 0), CMYKColor(0, 0, 0, 1)
# verso: papel claro; texto na cor de fundo se ela for escura, senão preto suave
PAPER = CMYKColor(0, .03, .04, 0); INK = BG_K if lum(BG) < .5 else CMYKColor(0, 0, 0, .9)
GREY = CMYKColor(0, 0, 0, .6)

PX = mm/12; BLEED = 3*mm; TW, TH = 85*mm, 54*mm; W, H = 1092*PX, 720*PX
F, FB = "Helvetica", "Helvetica-Bold"

def text(c, x, y, s, font, size, col, track=0.0, align="l"):
    w = pdfmetrics.stringWidth(s, font, size) + track*size*(len(s)-1)
    if align == "c": x -= w/2
    t = c.beginText(x, y); t.setFont(font, size); t.setFillColor(col); t.setCharSpace(track*size); t.textOut(s); c.drawText(t)

def fit(s, font, size, maxw):
    while size > 6 and pdfmetrics.stringWidth(s, font, size) > maxw: size -= .5
    return size

def front(c, ox, oy):
    c.setFillColor(BG_K); c.rect(ox, oy, W, H, stroke=0, fill=1)
    logo = cfg.get("logo")
    if logo and os.path.exists(logo):
        try:
            im = ImageReader(logo); iw, ih = im.getSize(); k = min(600/iw, 300/ih)
            w, h = iw*k*PX, ih*k*PX
            c.drawImage(im, ox+(W-w)/2, oy+(H-h)/2, w, h, mask="auto", preserveAspectRatio=True)
        except Exception:
            logo = None
    if not (logo and os.path.exists(logo)):
        nm = cfg.get("empresa") or cfg.get("nome") or ""
        sz = fit(nm, FB, 26, 760*PX); text(c, ox+W/2, oy+H/2-8, nm, FB, sz, FG_K, 0, "c")
    s = 54/46*PX; x0 = ox+(1092-104-54)*PX; ytop = oy+(720-72)*PX
    c.setStrokeColor(AC_K); c.setLineWidth(3.2*s); c.setLineCap(1)
    for r in (12, 22, 32, 42):
        cx = x0+2*s; cy = ytop-32*s
        c.arc(cx-r*s, cy-r*s, cx+r*s, cy+r*s, -38, 76)
    c.setFillColor(AC_K); c.rect(ox, oy, W, 14*PX, stroke=0, fill=1)

def back(c, ox, oy):
    c.setFillColor(PAPER); c.rect(ox, oy, W, H, stroke=0, fill=1)
    X = lambda px: ox+px*PX; Y = lambda py: oy+(720-py)*PX
    maxw = 580*PX
    text(c, X(100), Y(250), cfg.get("nome", ""), FB, fit(cfg.get("nome", ""), FB, 20, maxw), INK)
    if cfg.get("cargo"): text(c, X(100), Y(305), cfg["cargo"], F, fit(cfg["cargo"], F, 10.5, maxw), GREY)
    c.setFillColor(AC_K); c.rect(X(100), Y(345), 56*PX, 3*PX, stroke=0, fill=1)
    if cfg.get("empresa"): text(c, X(100), Y(395), cfg["empresa"].upper(), FB, fit(cfg["empresa"].upper(), FB, 7, maxw), INK, 0.12)
    if cfg.get("registro"): text(c, X(100), Y(435), cfg["registro"], F, 6.2, GREY, 0.04)
    tx, ty, ts = 762, 206, 230
    c.setFillColor(WHITE); c.roundRect(X(tx), Y(ty+ts), ts*PX, ts*PX, 14*PX, stroke=0, fill=1)
    m = [list(r) for r in segno.make(cfg["url"], error="m", micro=False).matrix]; n = len(m)
    u = (ts-44)/n; c.setFillColor(BLACK)
    for r, row in enumerate(m):
        k = 0
        while k < n:
            if row[k]:
                s0 = k
                while k < n and row[k]: k += 1
                c.rect(X(tx+22+s0*u), Y(ty+22+(r+1)*u), (k-s0)*u*PX+.05, u*PX+.05, stroke=0, fill=1)
            else: k += 1
    text(c, X(tx+ts/2), Y(463), "APROXIME OU ESCANEIE", FB, 4.2, INK, 0.08, "c")
    c.setFillColor(AC_K); c.rect(ox, oy, W, 14*PX, stroke=0, fill=1)

def make(path, marks):
    M = 7*mm if marks else 0
    c = canvas.Canvas(path, pagesize=(W+2*M, H+2*M)); c.setTitle("Cartão NFC - "+cfg.get("nome", ""))
    for page in (front, back):
        page(c, M, M)
        if marks:
            c.setStrokeColor(BLACK); c.setLineWidth(.25)
            l, r, b, t = M+BLEED, M+BLEED+TW, M+BLEED, M+BLEED+TH; g, ln = 1.0*mm, 4.0*mm
            for x in (l, r): c.line(x, M-g-ln, x, M-g); c.line(x, M+H+g, x, M+H+g+ln)
            for y in (b, t): c.line(M-g-ln, y, M-g, y); c.line(M+W+g, y, M+W+g+ln, y)
        c.showPage()
    c.save()

slug = cfg["slug"]
g = os.path.join(out, f"cartao-{slug}-grafica.pdf"); s = os.path.join(out, f"cartao-{slug}-sangria.pdf")
make(g, True); make(s, False)
try:
    subprocess.run(["pdftoppm", "-png", "-r", "110", s, os.path.join(out, f"previa-{slug}")], check=True)
except Exception as e:
    print("sem previews PNG:", e)
print("ok", g)
