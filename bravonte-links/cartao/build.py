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
def front(c,o):
    W,H=91*mm,60*mm; fill(c,NAVY); c.rect(o,o,W,H,stroke=0,fill=1)
    sh=15*mm; sw=sh*4928/5238
    c.drawImage(SYM,o+(W-sw)/2,o+H/2-sh/2+4.5*mm,sw,sh,mask='auto')
    lw=38*mm; lh=lw/WR
    # nome da Bravonte abaixo do símbolo (só o texto do logotipo, recortado do horizontal)
    c.drawImage(LBW,o+(W-lw)/2,o+H/2-sh/2+4.5*mm-6.5*mm-lh,lw,lh,mask='auto')
    nfc(c,o+W-8*mm-3.6*mm,o+8*mm+3.6*mm,BEIGE,1.0)
def back(c,o):
    W,H=91*mm,60*mm; fill(c,NAVY); c.rect(o,o,W,H,stroke=0,fill=1)
    x=o+8*mm; top=o+H-8*mm; base=o+8*mm
    text(c,x,top-5*mm,'Ortega','Inter-SemiBold',14,BEIGE,-.1)
    text(c,x,top-9.8*mm,'CEO','Inter-Regular',6.4,BEIGE,1.2)
    for i,s in enumerate(['(11) 97641-2552','bravonte.com']):
        text(c,x,o+H/2-3*mm-i*4.6*mm,s,'Inter-Regular',7.6,BEIGE,.1)
    lw=27*mm; lh=lw*1086/8000
    c.drawImage(LB,x,base,lw,lh,mask='auto')
    q=segno.make(URL,error='m'); m=q.matrix; n=len(m)
    box=21*mm; bx=o+W-8*mm-box; by=o+H/2-box/2
    fill(c,BEIGE); c.roundRect(bx,by,box,box,1.8*mm,stroke=0,fill=1)
    pad=1.8*mm; cell=(box-2*pad)/n; fill(c,NAVY)
    for r in range(n):
        for k in range(n):
            if m[r][k]: c.rect(bx+pad+k*cell,by+box-pad-(r+1)*cell,cell+.02,cell+.02,stroke=0,fill=1)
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
build(OUT+'/cartao-ortega-grafica.pdf',True); build(OUT+'/cartao-ortega-sem-marcas.pdf',False)
