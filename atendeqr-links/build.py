"""Gera as entregas da página de links atendeQR.

Uso: python3 build.py [pessoa]      (pessoa: elivelton, o padrão, ou mariana)
A foto fica em assets/foto.jpg (elivelton) ou assets/<pessoa>/foto.jpg; ela entra no topo, no .vcf e na prévia.
Saída em dist/<pessoa>/: index.html, artifact.html, contato.vcf, plugin .zip e modelo Elementor.
O og.png (prévia do WhatsApp) é gerado por og.mjs.
O número de WhatsApp é único do atendeQR e vale para todas as pessoas (TEL abaixo e TELEFONE em src/page.html).
"""
import base64, io, json, os, re, sys, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
A = os.path.join(HERE, "assets")
EMPRESA = "atendeQR"
FRASE = "Gestão de atendimento para estabelecimentos comerciais"
TEL = "16993096742"          # número único do atendeQR
SITE = "https://atendeqr.site"
# slug = endereço no WordPress; prefixo = nome interno do plugin (cada pessoa tem o seu, para instalar lado a lado)
PESSOAS = {
    "elivelton": dict(nome="Elivelton Viveiro", curto="Elivelton", cargo="Especialista em Consultoria Empresarial e Tecnologia",
                      email="elivelton@bravonte.com", linkedin="eliveltonalves", instagram="eliveltonalves",
                      slug="links", prefixo="", assets=A),
    "mariana": dict(nome="Mariana Junqueira Munhoz", curto="Mariana", cargo="Especialista em Planejamento Empresarial",
                    email="", linkedin="", instagram="",
                    slug="mariana", prefixo="mariana", assets=os.path.join(A, "mariana")),
}
KEY = sys.argv[1] if len(sys.argv) > 1 else "elivelton"
P = PESSOAS[KEY]
NOME, CARGO, EMAIL = P["nome"], P["cargo"], P["email"]
LINKEDIN = f"https://linkedin.com/in/{P['linkedin']}" if P["linkedin"] else ""
DIST = os.path.join(HERE, "dist", KEY)
os.makedirs(DIST, exist_ok=True)
FONTS = ('<link rel="preconnect" href="https://fonts.googleapis.com">\n'
         '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
         '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?'
         'family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=Figtree:wght@400;500;600;700&display=swap">')


def data_uri(name, mime):
    with open(os.path.join(A, name), "rb") as f:
        return f"data:{mime};base64," + base64.b64encode(f.read()).decode()


def foto():
    """Retorna (data URI ~400px para a página, JPEG base64 quadrado para o vcf) ou (None, None)."""
    src = next((os.path.join(P["assets"], n) for n in ("foto.jpg", "foto.jpeg", "foto.png") if os.path.exists(os.path.join(P["assets"], n))), None)
    if not src:
        return None, None
    from PIL import Image, ImageOps
    im = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
    def jpg(img):
        buf = io.BytesIO(); ImageOps.fit(img, (400, 400), centering=(0.5, 0.35)).save(buf, "JPEG", quality=82, optimize=True)
        return base64.b64encode(buf.getvalue()).decode()
    rosto = os.path.join(P["assets"], "foto-rosto.jpg")  # recorte quadrado no rosto para o .vcf, se existir
    face = ImageOps.exif_transpose(Image.open(rosto)).convert("RGB") if os.path.exists(rosto) else im
    return "data:image/jpeg;base64," + jpg(im), jpg(face)


def vcard(photo_b64):
    primeiro, _, resto = NOME.partition(" ")
    lines = ["BEGIN:VCARD", "VERSION:3.0", f"N:{P.get('sobrenome', resto)};{primeiro};;;", f"FN:{NOME}", f"ORG:{EMPRESA}",
             f"TITLE:{CARGO}", f"TEL;TYPE=CELL,VOICE:+55{TEL}"]
    if EMAIL:
        lines.append(f"EMAIL;TYPE=INTERNET:{EMAIL}")
    lines.append(f"URL:{SITE}")
    if LINKEDIN:
        lines += [f"X-SOCIALPROFILE;TYPE=linkedin:{LINKEDIN}", "item1.URL:" + LINKEDIN, "item1.X-ABLabel:LinkedIn"]
    lines.append("NOTE:Atendimento em todo o Brasil")
    if photo_b64:
        lines.append("PHOTO;ENCODING=b;TYPE=JPEG:" + photo_b64)
    lines.append("END:VCARD")
    out = []
    for l in lines:  # dobra linhas em 75 caracteres (RFC 2425)
        while len(l) > 75:
            out.append(l[:75]); l = " " + l[75:]
        out.append(l)
    return "\r\n".join(out) + "\r\n"


foto_uri, foto_b64 = foto()
def set_var(html, name, value):
    """Troca o valor de `var NOME = "...";` no bloco EDITE AQUI da página."""
    pat = re.compile(r'(var %s = )"[^"]*"' % name)
    assert pat.search(html), name
    return pat.sub(lambda m: m.group(1) + json.dumps(value, ensure_ascii=False), html, count=1)


page = open(os.path.join(HERE, "src", "page.html"), encoding="utf-8").read()
for var, val in (("NOME", NOME), ("NOME_CURTO", P["curto"]), ("CARGO", CARGO), ("TELEFONE", TEL), ("EMAIL", EMAIL),
                 ("LINKEDIN_PESSOA", P["linkedin"]), ("INSTAGRAM_PESSOA", P["instagram"])):
    page = set_var(page, var, val)
page = page.replace('<h1 id="nome">Elivelton</h1>', f'<h1 id="nome">{P["curto"]}</h1>')
page = page.replace('id="cargo">Especialista em Consultoria Empresarial e Tecnologia<', f'id="cargo">{CARGO}<')
page = page.replace(">E</text>", f">{P['curto'][0]}</text>").replace('aria-label="Foto de Elivelton Viveiro"', f'aria-label="Foto de {NOME}"')
page = page.replace('<p class="eyebrow" id="h-pes">Elivelton</p>', f'<p class="eyebrow" id="h-pes">{P["curto"]}</p>')
page = (page.replace("{{LOGO_DARK}}", data_uri("logo-horizontal_fundo-escuro.svg", "image/svg+xml"))
            .replace("{{SYMBOL_DARK}}", data_uri("simbolo_fundo-escuro.svg", "image/svg+xml"))
            .replace("{{FOTO}}", foto_uri or ""))

title = f"{P['curto']} · atendeQR"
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
<meta property="og:title" content="{NOME} · atendeQR">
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

def plugin_php():
    """Código do plugin. Para quem não é o padrão, troca os nomes internos e o endereço, para instalar lado a lado."""
    php = open(os.path.join(HERE, "plugin", "atendeqr-links.php"), encoding="utf-8").read()
    pre = P["prefixo"]
    if not pre:
        return php
    for old, new in (("atendeqr_links", f"atendeqr_{pre}"), ("atendeqr-links", f"atendeqr-{pre}"),
                     ("atqr_links", f"atqr_{pre}"), ("ATQR_LINKS", f"ATQR_{pre.upper()}")):
        php = php.replace(old, new)
    php = php.replace("'links'", f"'{P['slug']}'").replace("<code>links</code>", f"<code>{P['slug']}</code>")
    php = php.replace("Plugin Name: atendeQR · Página de links", f"Plugin Name: atendeQR · Página de links ({P['curto']})")
    php = php.replace("'Página de links', 'Página de links'", f"'Página de links ({P['curto']})', 'Página de links ({P['curto']})'")
    php = php.replace("<h1>Página de links</h1>", f"<h1>Página de links ({P['curto']})</h1>")
    return php


pasta = "atendeqr-links" if not P["prefixo"] else f"atendeqr-{P['prefixo']}"
with zipfile.ZipFile(os.path.join(DIST, f"{pasta}-plugin.zip"), "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr(f"{pasta}/{pasta}.php", plugin_php())
    z.writestr(f"{pasta}/pagina.html", plugin_html)
    z.writestr(f"{pasta}/assets/contato.vcf", vcf)
    og = os.path.join(P["assets"], "og.png")
    z.write(og if os.path.exists(og) else os.path.join(A, "icone_laranja_512px.png"), f"{pasta}/assets/og.png")

# Elementor: a página inteira num widget HTML, layout Canvas, seção sem margens.
widget_html = FONTS + "\n" + page.replace("{{VCF_URL}}", "") + \
    "\n<style>.elementor-widget-html,.elementor-widget-container{margin:0!important;padding:0!important}" \
    "body.elementor-template-canvas{background:#FBF8F4;margin:0}</style>"
tpl = {
    "version": "0.4", "title": f"atendeQR · Página de links ({P['curto']})", "type": "page",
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
json.dump(tpl, open(os.path.join(DIST, f"{pasta}-elementor.json"), "w", encoding="utf-8"), ensure_ascii=False)

for n in sorted(os.listdir(DIST)):
    print(f"{n:34} {os.path.getsize(os.path.join(DIST, n)):>8} bytes")
print("foto:", "sim" if foto_uri else "não (mostra a inicial)")
