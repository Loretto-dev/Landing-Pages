"""Gera as entregas da página de links atendeQR.

Uso: python3 build.py
Se existir assets/foto.jpg (ou .png), ela entra no topo, no .vcf e na prévia.
Saída em dist/: index.html, artifact.html, contato.vcf,
atendeqr-links-plugin.zip e atendeqr-links-elementor.json.
O og.png (prévia do WhatsApp) é gerado por og.py.
"""
import base64, io, json, os, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
A = os.path.join(HERE, "assets")
DIST = os.path.join(HERE, "dist")
os.makedirs(DIST, exist_ok=True)

NOME, EMPRESA = "Elivelton Viveiro", "atendeQR"
CARGO = "Especialista em Consultoria Empresarial e Tecnologia"
FRASE = "Gestão de atendimento para estabelecimentos comerciais"
TEL, EMAIL = "16991196610", "elivelton@bravonte.com"
SITE, LINKEDIN = "https://atendeqr.site", "https://linkedin.com/in/eliveltonalves"
FONTS = ('<link rel="preconnect" href="https://fonts.googleapis.com">\n'
         '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
         '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?'
         'family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=Figtree:wght@400;500;600;700&display=swap">')


def data_uri(name, mime):
    with open(os.path.join(A, name), "rb") as f:
        return f"data:{mime};base64," + base64.b64encode(f.read()).decode()


def foto():
    """Retorna (data URI ~400px para a página, JPEG base64 quadrado para o vcf) ou (None, None)."""
    src = next((os.path.join(A, n) for n in ("foto.jpg", "foto.jpeg", "foto.png") if os.path.exists(os.path.join(A, n))), None)
    if not src:
        return None, None
    from PIL import Image, ImageOps
    im = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
    def jpg(img):
        buf = io.BytesIO(); ImageOps.fit(img, (400, 400), centering=(0.5, 0.35)).save(buf, "JPEG", quality=82, optimize=True)
        return base64.b64encode(buf.getvalue()).decode()
    rosto = os.path.join(A, "foto-rosto.jpg")  # recorte quadrado no rosto para o .vcf, se existir
    face = ImageOps.exif_transpose(Image.open(rosto)).convert("RGB") if os.path.exists(rosto) else im
    return "data:image/jpeg;base64," + jpg(im), jpg(face)


def vcard(photo_b64):
    lines = ["BEGIN:VCARD", "VERSION:3.0", "N:Viveiro;Elivelton;;;", f"FN:{NOME}", f"ORG:{EMPRESA}",
             f"TITLE:{CARGO}", f"TEL;TYPE=CELL,VOICE:+55{TEL}", f"EMAIL;TYPE=INTERNET:{EMAIL}",
             f"URL:{SITE}", f"X-SOCIALPROFILE;TYPE=linkedin:{LINKEDIN}",
             "item1.URL:" + LINKEDIN, "item1.X-ABLabel:LinkedIn",
             "NOTE:Atendimento em todo o Brasil"]
    if photo_b64:
        lines.append("PHOTO;ENCODING=b;TYPE=JPEG:" + photo_b64)
    lines.append("END:VCARD")
    out = []
    for l in lines:  # dobra linhas em 75 caracteres (RFC 2425)
        while len(l) > 75:
            out.append(l[:75]); l = " " + l[75:]
        out.append(l)
    return "\r\n".join(out) + "\r\n"


page = open(os.path.join(HERE, "src", "page.html"), encoding="utf-8").read()
foto_uri, foto_b64 = foto()
page = (page.replace("{{LOGO_DARK}}", data_uri("logo-horizontal_fundo-escuro.svg", "image/svg+xml"))
            .replace("{{SYMBOL_DARK}}", data_uri("simbolo_fundo-escuro.svg", "image/svg+xml"))
            .replace("{{FOTO}}", foto_uri or ""))

title = "Elivelton · atendeQR"
desc = f"{CARGO}. {FRASE}. Atendimento em todo o Brasil."
head = f"""<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta name="theme-color" content="#0B2A33">
<link rel="icon" type="image/png" sizes="32x32" href="{data_uri('icone_laranja_32px.png', 'image/png')}">
<link rel="apple-touch-icon" href="{data_uri('icone_laranja_180px.png', 'image/png')}">
<meta property="og:title" content="Elivelton Viveiro · atendeQR">
<meta property="og:description" content="{FRASE}. Fale comigo no WhatsApp.">
<meta property="og:locale" content="pt_BR">
<!--OG_EXTRA-->
{FONTS}
</head>
<body>
"""
tail = "\n</body>\n</html>\n"

standalone = head + page.replace("{{VCF_URL}}", "") + tail
open(os.path.join(DIST, "index.html"), "w", encoding="utf-8").write(standalone)

plugin_html = head + page.replace("{{VCF_URL}}", "%%VCF_URL%%") + tail

artifact = (f'<title>atendeQR Links</title>\n<meta name="claude:viewport-fit-sides" content="cover">\n{FONTS}\n'
            + page.replace("{{VCF_URL}}", ""))
open(os.path.join(DIST, "artifact.html"), "w", encoding="utf-8").write(artifact)

vcf = vcard(foto_b64)
open(os.path.join(DIST, "contato.vcf"), "w", encoding="utf-8", newline="").write(vcf)

with zipfile.ZipFile(os.path.join(DIST, "atendeqr-links-plugin.zip"), "w", zipfile.ZIP_DEFLATED) as z:
    z.write(os.path.join(HERE, "plugin", "atendeqr-links.php"), "atendeqr-links/atendeqr-links.php")
    z.writestr("atendeqr-links/pagina.html", plugin_html)
    z.writestr("atendeqr-links/assets/contato.vcf", vcf)
    og = os.path.join(A, "og.png")
    z.write(og if os.path.exists(og) else os.path.join(A, "icone_laranja_512px.png"), "atendeqr-links/assets/og.png")

# Elementor: a página inteira num widget HTML, layout Canvas, seção sem margens.
widget_html = FONTS + "\n" + page.replace("{{VCF_URL}}", "") + \
    "\n<style>.elementor-widget-html,.elementor-widget-container{margin:0!important;padding:0!important}" \
    "body.elementor-template-canvas{background:#FBF8F4;margin:0}</style>"
tpl = {
    "version": "0.4", "title": "atendeQR · Página de links", "type": "page",
    "page_settings": {"template": "elementor_canvas", "hide_title": "yes",
                      "background_background": "classic", "background_color": "#FBF8F4"},
    "content": [{
        "id": "aq1sec0", "elType": "section", "isInner": False,
        "settings": {"layout": "full_width", "gap": "no", "stretch_section": "section-stretched",
                     "padding": {"unit": "px", "top": "0", "right": "0", "bottom": "0", "left": "0", "isLinked": True},
                     "margin": {"unit": "px", "top": "0", "right": 0, "bottom": "0", "left": 0, "isLinked": True}},
        "elements": [{
            "id": "aq1col0", "elType": "column", "isInner": False,
            "settings": {"_column_size": 100, "_inline_size": None,
                         "padding": {"unit": "px", "top": "0", "right": "0", "bottom": "0", "left": "0", "isLinked": True}},
            "elements": [{"id": "aq1htm0", "elType": "widget", "widgetType": "html",
                          "settings": {"html": widget_html}, "elements": []}],
        }],
    }],
}
json.dump(tpl, open(os.path.join(DIST, "atendeqr-links-elementor.json"), "w", encoding="utf-8"), ensure_ascii=False)

for n in sorted(os.listdir(DIST)):
    print(f"{n:34} {os.path.getsize(os.path.join(DIST, n)):>8} bytes")
print("foto:", "sim" if foto_uri else "não (mostra a inicial)")
