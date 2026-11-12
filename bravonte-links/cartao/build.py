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
def front(c,o):
    W,H=91*mm,60*mm; fill(c,NAVY); c.rect(o,o,W,H,stroke=0,fill=1)
    lw=54*mm; lh=lw*1086/8000
    c.drawImage(LB,o+(W-lw)/2,o+H/2-lh/2+2*mm,lw,lh,mask='auto')
    text(c,o+W/2,o+H/2-9*mm,'Do comum à história.','Inter-Regular',7.2,BEIGE,.4,'c')
def back(c,o):
    W,H=91*mm,60*mm; fill(c,BEIGE); c.rect(o,o,W,H,stroke=0,fill=1)
    x=o+7*mm  # trim 3 + 4 safe
    top=o+H-7*mm
    text(c,x,top-7*mm,'Ortega','Inter-Bold',17,NAVY,-.2)
    text(c,x,top-11.8*mm,'CEO','Inter-SemiBold',7.5,NAVY,.3)
    y=o+H/2+1*mm
    for i,s in enumerate(['(11) 97641-2552','bravonte.com']):
        text(c,x,y-i*5*mm,s,'Inter-Medium',8.5,NAVY,.1)
    lw=34*mm; lh=lw*1086/8000
    c.drawImage(LN,x,o+7*mm,lw,lh,mask='auto')
    # QR
    q=segno.make(URL,error='m'); m=q.matrix; n=len(m); quiet=1
    box=24*mm; bx=o+W-7*mm-box; by=o+H/2-box/2+3.5*mm
    fill(c,WHITE); c.roundRect(bx,by,box,box,2*mm,stroke=0,fill=1)
    pad=2.2*mm; cell=(box-2*pad)/n; fill(c,NAVY)
    for r in range(n):
        for k in range(n):
            if m[r][k]: c.rect(bx+pad+k*cell,by+box-pad-(r+1)*cell,cell+.02,cell+.02,stroke=0,fill=1)
    text(c,bx+box/2,by-3.4*mm,'APROXIME O CELULAR','Inter-SemiBold',4.6,NAVY,.5,'c')
    nfc(c,bx+box/2-1.8*mm,by-8.6*mm)
def nfc(c,cx,cy):
    # símbolo de aproximação (contactless): 4 ondas abrindo para a direita
    c.setStrokeColorCMYK(*NAVY); c.setLineWidth(.55*mm*0.8); c.setLineCap(1)
    for r in (1.1,2.2,3.3,4.4):
        r*=mm; c.arc(cx-r,cy-r,cx+r,cy+r,-42,84)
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
