# Landing Pages

| Página | Pasta | Descrição |
| --- | --- | --- |
| OnV — Obra no Varejo · Pisos de Concreto & Radier ([ao vivo](https://onv-pisos.vercel.app)) | [`onv-pisos/`](onv-pisos/) | Landing page de conversão para radier e pisos de concreto com acabamento mecanizado (Eng. Francisco José Junqueira). |
| Ana Beatriz Junqueira Munhoz Advocacia — Direito Previdenciário | [`ana-beatriz-advocacia/`](ana-beatriz-advocacia/) | Landing page de conversão para advocacia previdenciária em Franca-SP (Instagram + Google). |
| Daniela Consórcios — Links | [`daniela-consorcios-links/`](daniela-consorcios-links/) | Página de links (mobile-first) da Daniela, especialista em consórcios: WhatsApp com mensagem pré-preenchida por objetivo (Casa, Carro, Viagem, Cirurgia, Alavancagem), Instagram e prévia OG. |
| Ana Beatriz Junqueira Munhoz — Links | [`ana-beatriz-links/`](ana-beatriz-links/) | Página de links (estilo cartão de perfil) com grafismo e logo do perfil dela. |

## onv-pisos

Página estática (HTML + CSS + JS puro, sem build). Para visualizar localmente:

```bash
npx serve onv-pisos
```

Para publicar, basta servir a pasta `onv-pisos/` em qualquer hospedagem estática (Vercel, Netlify, GitHub Pages, Hostinger etc.).

**Conversão**
- Todos os CTAs levam ao WhatsApp `(16) 99131-2269` com mensagem pré-preenchida.
- O formulário de orçamento monta a mensagem (nome, cidade, serviço, área, prazo, detalhes) e abre o WhatsApp — não precisa de backend.
- Botão flutuante de WhatsApp no desktop e barra fixa "Ligar / Pedir orçamento" no mobile.
- Eventos `cta_click` e `generate_lead` são enviados para `window.dataLayer` (Google Tag Manager) e, se o Meta Pixel estiver instalado, `Contact` e `Lead` via `fbq`.

**Para ajustar antes de publicar**
- `og:image` / JSON-LD usam caminhos relativos; troque por URLs absolutas quando o domínio final estiver definido.
- Adicione o snippet do GTM / Meta Pixel no `<head>` se for rodar tráfego pago.
- O texto "Atendimento na região" é genérico — vale citar as cidades atendidas.
