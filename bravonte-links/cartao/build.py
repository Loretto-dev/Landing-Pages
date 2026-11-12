import sys, segno, io
from PIL import Image
from fontTools.ttLib import TTFont
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from reportlab.pdfgen import canvas
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont as RLFont
from reportlab.lib.utils import ImageReader
import os
U='/root/.claude/uploads/2d3869ad-4003-59bb-b0a0-57bc85281475/'
URL=sys.argv[1] if len(sys.argv)>1 else 'https://ortega.aproximebrasil.online/bravonte'
OUT=sys.argv[2] if len(sys.argv)>2 else '.'
NAME=sys.argv[3] if len(sys.argv)>3 else 'ORTEGA'
PHONE=sys.argv[4] if len(sys.argv)>4 else '(27) 99829-2316'
SLUG=sys.argv[5] if len(sys.argv)>5 else 'ortega'
NAMESP=float(sys.argv[6]) if len(sys.argv)>6 else 3.0
NAMESZ=float(sys.argv[7]) if len(sys.argv)>7 else 9.2
def otf2ttf(src,dst):
    if os.path.exists(dst): return
    f=TTFont(src); gs=f.getGlyphSet(); glyf={}
    for n in f.getGlyphOrder():
        pen=TTGlyphPen(gs); gs[n].draw(Cu2QuPen(pen,1.0,reverse_direction=True)); glyf[n]=pen.glyph()
    from fontTools.ttLib import newTable
    f['loca']=newTable('loca'); f['glyf']=g=newTable('glyf'); g.glyphOrder=f.getGlyphOrder(); g.glyphs=glyf
    del f['CFF ']
    if 'VORG' in f: del f['VORG']
    f['maxp']=newTable('maxp'); m=f['maxp']; m.tableVersion=0x00010000
    for a in 'maxZones maxTwilightPoints maxStorage maxFunctionDefs maxInstructionDefs maxStackElements maxSizeOfInstructions maxComponentElements'.split(): setattr(m,a,0)
    m.maxZones=1; m.maxPoints=m.maxContours=m.maxCompositePoints=m.maxCompositeContours=m.maxComponentDepth=0; m.numGlyphs=len(glyf)
    f['head'].glyphDataFormat=0; f.sfntVersion='\x00\x01\x00\x00'; f['post'].formatType=2.0; f['post'].extraNames=[]; f['post'].mapping={}; f['post'].glyphOrder=f.getGlyphOrder()
    f.save(dst)
for w in ('Regular','Medium','SemiBold','Bold'):
    otf2ttf(f'/usr/share/fonts/opentype/inter/Inter-{w}.otf',f'fonts/Inter-{w}.ttf'); pdfmetrics.registerFont(RLFont(f'Inter-{w}',f'fonts/Inter-{w}.ttf'))
NAVY=(1,.44,.10,.91); BEIGE=(.16,.15,.16,0); WHITE=(0,0,0,0)
def logo(n,w=1600):
    im=Image.open(U+n); im=im.resize((w,int(w*im.height/im.width)),Image.LANCZOS); b=io.BytesIO(); im.save(b,'PNG'); b.seek(0); return ImageReader(b)
LB=logo('d324ed0e-Logotipo_Bravonte_versa_o_horizontal_2.png'); LN=logo('45fe08c9-Logotipo_Bravonte_versa_o_horizontal_1.png')
def fill(c,col): c.setFillColorCMYK(*col)
def text(c,x,y,s,font,size,col,sp=0,anchor='l'):
    fill(c,col); t=c.beginText(); t.setFont(font,size); t.setCharSpace(sp); w=pdfmetrics.stringWidth(s,font,size)+sp*(len(s)-1)
    if anchor=='c': x-=w/2
    t.setTextOrigin(x,y); t.textOut(s); c.drawText(t)
def wordmark(n,w=1400):
    im=Image.open(U+n).convert('RGBA'); a=im.split()[3]
    cols=[a.crop((x,0,x+1,im.height)).getbbox() is not None for x in range(im.width)]
    x=0
    while cols[x]: x+=1          # percorre o escudo
    while not cols[x]: x+=1      # vão entre escudo e texto
    im=im.crop((x,0,im.width,im.height)); im=im.crop(im.getbbox())
    im=im.resize((w,int(w*im.height/im.width)),Image.LANCZOS); b=io.BytesIO(); im.save(b,'PNG'); b.seek(0)
    return ImageReader(b), im.width/im.height
LBW,WR=wordmark('d324ed0e-Logotipo_Bravonte_versa_o_horizontal_2.png')
SYM=logo('2afd8070-Si_mbolo_Bravonte_2.png',900)
from reportlab.lib.colors import CMYKColor
def WM():
    im=Image.open(U+'2afd8070-Si_mbolo_Bravonte_2.png').convert('RGBA').resize((1400,int(1400*5238/4928)),Image.LANCZOS)
    r,g,b,a=im.split(); a=a.point(lambda v:int(v*.065)); im=Image.merge('RGBA',(r,g,b,a))
    bf=io.BytesIO(); im.save(bf,'PNG'); bf.seek(0); return ImageReader(bf)
WMK=WM()
LIGHT=(.08,.07,.08,0)   # prata do logo
SX=85*mm/1016; SY=54*mm/662   # referência (px da arte da Mariana) -> mm
def P(o,px,py,H):           # px,py (topo-esq da referência) -> pt no PDF
    return o+3*mm+px*SX, o+3*mm+(662-py)*SY
def bg(c,o,cxp,cyp):
    W,H=91*mm,60*mm; c.saveState(); p=c.beginPath(); p.rect(o,o,W,H); c.clipPath(p,stroke=0,fill=0)
    x,y=P(o,cxp,cyp,H)
    c.radialGradient(x,y,70*mm,[CMYKColor(1,.50,.14,.78),CMYKColor(*NAVY)],[0,1],extend=True)
    c.restoreState()
def wm(c,o,px,py,w):   # marca d'água: canto superior esquerdo (px,py), largura w px da referência
    W,H=91*mm,60*mm; c.saveState(); p=c.beginPath(); p.rect(o,o,W,H); c.clipPath(p,stroke=0,fill=0)
    x,y=P(o,px,py,H); ww=w*SX; hh=ww*5238/4928
    c.drawImage(WMK,x,y-hh,ww,hh,mask='auto'); c.restoreState()
def front(c,o):
    W,H=91*mm,60*mm; bg(c,o,508,330); wm(c,o,-60,-90,1130)
    cx,cy=P(o,508,330,H)
    x,y=P(o,453,330,H); sw=110*SX; sh=117*SY
    c.drawImage(SYM,x,y,sw,sh,mask='auto')
    ww=445*SX; hh=ww/WR; x,y=P(o,285,392,H)
    c.drawImage(LBW,x,y,ww,hh,mask='auto')
    text(c,cx,P(o,0,432,H)[1],'INTELIGÊNCIA DE NEGÓCIOS','Inter-Medium',4.3,BEIGE,.85,'c')
def back(c,o):
    W,H=91*mm,60*mm; bg(c,o,300,330); wm(c,o,580,-20,860)
    x,y=P(o,135,208,H); c.drawImage(SYM,x,y,83*SX,88*SY,mask='auto')
    nfc(c,*P(o,820,166,H),BEIGE,1.12)
    x,y=P(o,135,460,H); text(c,x,y,NAME,'Inter-Medium',NAMESZ,LIGHT,NAMESP)
    fill(c,BEIGE); x,y=P(o,135,486,H); c.rect(x,y,70*SX,.3*mm,stroke=0,fill=1)
    x,y=P(o,135,530,H); text(c,x,y,PHONE,'Inter-Regular',8.2,BEIGE,1.4)
    q=segno.make(URL,error='m'); m=q.matrix; n=len(m)
    bx,by=P(o,716,540,H); box=168*SX; 
    fill(c,(.12,.10,.10,0)); c.roundRect(bx,by,box,168*SY,1.6*mm,stroke=0,fill=1)
    pad=1.5*mm; cell=(box-2*pad)/n; fill(c,NAVY)
    for r in range(n):
        for k in range(n):
            if m[r][k]: c.rect(bx+pad+k*cell,by+168*SY-pad-(r+1)*cell,cell+.02,cell+.02,stroke=0,fill=1)
def nfc(c,cx,cy,col=NAVY,k=1.0):
    # símbolo de aproximação (contactless): 4 ondas abrindo para a direita
    c.setStrokeColorCMYK(*col); c.setLineWidth(.55*mm*0.8*k); c.setLineCap(1)
    for r in (1.1,2.2,3.3,4.4):
        r=r*k*mm; c.arc(cx-r,cy-r,cx+r,cy+r,-42,84)
def marks(c,o,pw,ph):
    c.setLineWidth(.25); c.setStrokeColorCMYK(0,0,0,1); t=o+3*mm; L=3.5*mm
    xs=[t,t+85*mm]; ys=[t,t+54*mm]
    for x in xs:
        for y0,y1 in ((0,L),(ph-L,ph)): c.line(x,y0,x,y1)
    for y in ys:
        for x0,x1 in ((0,L),(pw-L,pw)): c.line(x0,y,x1,y)
def build(path,with_marks):
    o=5*mm if with_marks else 0
    pw,ph=(91*mm+2*o),(60*mm+2*o)
    c=canvas.Canvas(path,pagesize=(pw,ph),initialFontName='Inter-Regular',initialFontSize=8); c.setTitle('Cartão Bravonte - Ortega')
    for f in (front,back):
        f(c,o)
        if with_marks: marks(c,o,pw,ph)
        c.showPage()
    c.save()
build(OUT+f'/cartao-{SLUG}-grafica.pdf',True); build(OUT+f'/cartao-{SLUG}-sem-marcas.pdf',False)
